import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../common/prisma.service';
import { CryptoService } from '../../common/crypto.service';
import { AuditService } from '../../common/audit.service';
import { RateLimitService } from '../../common/rate-limit.service';
import { STAFF_ROLES, type AuthenticatedUser, type RoleCode } from '@pamch/shared-types';

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const ACCESS_TTL_SECONDS = Number(process.env.JWT_ACCESS_TTL_SECONDS || 900);
const REFRESH_TTL_MS = Number(process.env.JWT_REFRESH_TTL_SECONDS || 1209600) * 1000;
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

export interface TokenBundle {
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
  user: AuthenticatedUser;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    private readonly rateLimit: RateLimitService,
  ) {}

  async requestOtp(phone: string, ip?: string): Promise<{ message: string; devOtp?: string }> {
    this.rateLimit.check(`otp:ip:${ip || 'unknown'}`, 10, 300);
    this.rateLimit.check(`otp:phone:${phone}`, 5, 600);

    const recent = await this.prisma.otpChallenge.findFirst({
      where: {
        phone,
        createdAt: { gte: new Date(Date.now() - OTP_COOLDOWN_MS) },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (recent) {
      throw new BadRequestException({
        statusCode: 429,
        code: 'OTP_COOLDOWN',
        message: 'Please wait 60 seconds before requesting another OTP.',
      });
    }

    const code = this.crypto.generateNumericOtp(6);
    const codeHash = this.crypto.sha256(`${phone}:${code}`);

    await this.prisma.otpChallenge.create({
      data: {
        phone,
        codeHash,
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
        maxAttempts: 5,
        ipHash: ip ? this.crypto.sha256(ip) : null,
      },
    });

    await this.audit.log({
      action: 'AUTH_OTP_REQUESTED',
      resourceType: 'OtpChallenge',
      ip,
      metadata: { channel: 'SMS_DLT' },
    });

    // Never expose OTP in production; only return in non-production sandbox mode for dev testing
    const isSandbox = process.env.SMS_PROVIDER !== 'live' && process.env.NODE_ENV !== 'production';
    return {
      message: 'If the mobile number is valid, a 6-digit OTP has been sent.',
      ...(isSandbox ? { devOtp: code } : {}),
    };
  }

  async verifyOtp(
    phone: string,
    code: string,
    clientType: 'web' | 'mobile',
    profile?: {
      fullName?: string;
      email?: string;
      ageYears?: number;
      city?: string;
      password?: string;
    },
    ip?: string,
    userAgent?: string,
  ): Promise<TokenBundle> {
    this.rateLimit.check(`otp-verify:ip:${ip || 'unknown'}`, 20, 300);

    const challenge = await this.prisma.otpChallenge.findFirst({
      where: { phone, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!challenge || challenge.expiresAt < new Date()) {
      throw new UnauthorizedException('OTP expired or not found');
    }
    if (challenge.attempts >= challenge.maxAttempts) {
      throw new UnauthorizedException('Maximum OTP verification attempts exceeded');
    }

    const expectedHash = this.crypto.sha256(`${phone}:${code}`);
    if (!this.crypto.timingSafeEqualHex(challenge.codeHash, expectedHash)) {
      await this.prisma.otpChallenge.update({
        where: { id: challenge.id },
        data: { attempts: { increment: 1 } },
      });
      throw new UnauthorizedException('Invalid OTP code');
    }

    const emailClean = profile?.email ? profile.email.trim().toLowerCase() : undefined;
    const dobFromAge = profile?.ageYears
      ? new Date(Date.UTC(new Date().getUTCFullYear() - profile.ageYears, 0, 1))
      : undefined;

    if (emailClean) {
      const existingEmail = await this.prisma.user.findUnique({ where: { email: emailClean } });
      if (existingEmail && existingEmail.phone !== phone) {
        throw new BadRequestException('An account with this email already exists. Please sign in.');
      }
    }

    await this.prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { consumedAt: new Date() },
    });

    const passwordHash = profile?.password
      ? await this.crypto.hashPassword(profile.password)
      : undefined;

    let user = await this.prisma.user.findUnique({
      where: { phone },
      include: { roles: { include: { role: true } }, doctorProfile: true },
    });

    if (!user) {
      const patientRole = await this.prisma.role.findUniqueOrThrow({ where: { code: 'PATIENT' } });
      user = await this.prisma.user.create({
        data: {
          phone,
          email: emailClean || null,
          fullName: profile?.fullName?.trim() || 'Patient',
          passwordHash: passwordHash ?? null,
          isPhoneVerified: true,
          roles: { create: [{ roleId: patientRole.id }] },
          patientProfile: {
            create: {
              city: profile?.city?.trim() || null,
              dateOfBirth: dobFromAge ?? null,
            },
          },
        },
        include: { roles: { include: { role: true } }, doctorProfile: true },
      });
    } else {
      if (!user.isActive || user.deletedAt) {
        throw new ForbiddenException('Account is deactivated');
      }
      // Update profile details if supplied during registration/completion
      if (profile?.fullName || emailClean || passwordHash || profile?.city || dobFromAge) {
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: {
            ...(profile?.fullName?.trim() ? { fullName: profile.fullName.trim() } : {}),
            ...(emailClean ? { email: emailClean } : {}),
            ...(passwordHash ? { passwordHash } : {}),
            patientProfile: {
              upsert: {
                create: {
                  city: profile?.city?.trim() || null,
                  dateOfBirth: dobFromAge ?? null,
                },
                update: {
                  ...(profile?.city?.trim() ? { city: profile.city.trim() } : {}),
                  ...(dobFromAge ? { dateOfBirth: dobFromAge } : {}),
                },
              },
            },
          },
          include: { roles: { include: { role: true } }, doctorProfile: true },
        });
      }
    }

    const bundle = await this.issueSessionTokens(user, clientType, ip, userAgent);
    await this.audit.log({
      actorUserId: user.id,
      actorRoles: bundle.user.roles,
      action: 'AUTH_OTP_LOGIN',
      resourceType: 'Session',
      ip,
      userAgent,
    });
    return bundle;
  }

  async loginWithEmail(
    email: string,
    password: string,
    clientType: 'web' | 'mobile',
    totpCode?: string,
    recoveryCode?: string,
    ip?: string,
    userAgent?: string,
  ): Promise<TokenBundle | { mfaRequired: true; message: string }> {
    this.rateLimit.check(`login:ip:${ip || 'unknown'}`, 20, 300);

    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: { roles: { include: { role: true } }, doctorProfile: true, mfaRecoveryCodes: true },
    });

    if (!user || !user.passwordHash || !user.isActive || user.deletedAt) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new ForbiddenException('Account temporarily locked due to repeated failed attempts');
    }

    const valid = await this.crypto.verifyPassword(user.passwordHash, password);
    if (!valid) {
      const failed = user.failedLoginAttempts + 1;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: failed,
          lockedUntil: failed >= MAX_FAILED_LOGINS ? new Date(Date.now() + LOCKOUT_MS) : null,
        },
      });
      await this.audit.log({
        actorUserId: user.id,
        action: 'AUTH_LOGIN_FAILED',
        resourceType: 'User',
        resourceId: user.id,
        outcome: 'DENIED',
        ip,
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    const roleCodes = user.roles.map((r) => r.role.code as RoleCode);
    const isStaff = roleCodes.some((r) => STAFF_ROLES.includes(r));

    if (user.mfaEnabled || (isStaff && process.env.REQUIRE_STAFF_MFA === 'true')) {
      if (!user.mfaEnabled) {
        // Prompt setup flow once authenticated in dev; strict prod enforces MFA before actions
      } else if (totpCode) {
        if (!user.totpSecretEnc) throw new UnauthorizedException('MFA misconfigured');
        const secret = this.crypto.decryptField(user.totpSecretEnc);
        if (!this.crypto.verifyTotp(secret, totpCode)) {
          throw new UnauthorizedException('Invalid authenticator code');
        }
      } else if (recoveryCode) {
        const rcHash = this.crypto.sha256(recoveryCode.trim().toUpperCase());
        const match = user.mfaRecoveryCodes.find((c) => !c.usedAt && c.codeHash === rcHash);
        if (!match) throw new UnauthorizedException('Invalid or already used recovery code');
        await this.prisma.mfaRecoveryCode.update({
          where: { id: match.id },
          data: { usedAt: new Date() },
        });
      } else {
        return { mfaRequired: true, message: 'Enter your 6-digit TOTP authenticator code.' };
      }
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });

    const bundle = await this.issueSessionTokens(user, clientType, ip, userAgent);
    await this.audit.log({
      actorUserId: user.id,
      actorRoles: bundle.user.roles,
      action: 'AUTH_EMAIL_LOGIN',
      resourceType: 'Session',
      ip,
      userAgent,
    });
    return bundle;
  }

  /**
   * Rotating refresh token with reuse detection:
   * Presenting an already-rotated token immediately revokes the ENTIRE session family.
   */
  async rotateRefreshToken(rawToken: string, ip?: string, userAgent?: string): Promise<TokenBundle> {
    const tokenHash = this.crypto.sha256(rawToken);
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        session: {
          include: {
            user: {
              include: { roles: { include: { role: true } }, doctorProfile: true },
            },
          },
        },
      },
    });

    if (!existing) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (existing.revokedAt || existing.session.isRevoked) {
      // Reuse detection — revoke entire session family immediately
      await this.prisma.session.update({
        where: { id: existing.sessionId },
        data: { isRevoked: true, revokedReason: 'REFRESH_TOKEN_REUSE_DETECTED' },
      });
      await this.prisma.refreshToken.updateMany({
        where: { sessionId: existing.sessionId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.log({
        actorUserId: existing.session.userId,
        action: 'AUTH_REFRESH_REUSE_DETECTED',
        resourceType: 'Session',
        resourceId: existing.sessionId,
        outcome: 'DENIED',
        ip,
        userAgent,
      });
      throw new UnauthorizedException('Session compromised and revoked. Please sign in again.');
    }

    if (existing.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    const newRawRefresh = this.crypto.randomToken(48);
    const newHash = this.crypto.sha256(newRawRefresh);
    const newToken = await this.prisma.refreshToken.create({
      data: {
        sessionId: existing.sessionId,
        tokenHash: newHash,
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      },
    });
    await this.prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date(), replacedBy: newToken.id },
    });
    await this.prisma.session.update({
      where: { id: existing.sessionId },
      data: { lastSeenAt: new Date() },
    });

    const userDto = this.toAuthenticatedUser(existing.session.user);
    const accessToken = await this.signAccessToken(userDto);
    return {
      accessToken,
      refreshToken: newRawRefresh,
      csrfToken: this.crypto.randomToken(24),
      user: userDto,
    };
  }

  async setupMfa(userId: string) {
    const secret = this.crypto.generateTotpSecret();
    const recoveryCodes = Array.from({ length: 8 }, () =>
      this.crypto.randomToken(6).toUpperCase().replace(/[^A-Z0-9]/g, 'X').slice(0, 10),
    );
    await this.prisma.user.update({
      where: { id: userId },
      data: { totpSecretEnc: this.crypto.encryptField(secret) },
    });
    await this.prisma.mfaRecoveryCode.deleteMany({ where: { userId } });
    await this.prisma.mfaRecoveryCode.createMany({
      data: recoveryCodes.map((c) => ({ userId, codeHash: this.crypto.sha256(c) })),
    });
    return {
      secret,
      otpauthUri: `otpauth://totp/PAMCH:${userId}?secret=${secret}&issuer=PAMCH`,
      recoveryCodes,
    };
  }

  async verifyAndEnableMfa(userId: string, totpCode: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.totpSecretEnc) throw new BadRequestException('Run MFA setup first');
    const secret = this.crypto.decryptField(user.totpSecretEnc);
    if (!this.crypto.verifyTotp(secret, totpCode)) {
      throw new UnauthorizedException('Invalid TOTP code');
    }
    await this.prisma.user.update({ where: { id: userId }, data: { mfaEnabled: true } });
    await this.audit.log({
      actorUserId: userId,
      action: 'AUTH_MFA_ENABLED',
      resourceType: 'User',
      resourceId: userId,
    });
    return { mfaEnabled: true };
  }

  async listSessions(userId: string) {
    return this.prisma.session.findMany({
      where: { userId, isRevoked: false, expiresAt: { gt: new Date() } },
      select: { id: true, clientType: true, userAgent: true, createdAt: true, lastSeenAt: true },
      orderBy: { lastSeenAt: 'desc' },
    });
  }

  async logoutByRefresh(rawRefresh?: string) {
    if (!rawRefresh) return;
    const tokenHash = this.crypto.sha256(rawRefresh);
    const rt = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (rt) {
      await this.prisma.session.update({
        where: { id: rt.sessionId },
        data: { isRevoked: true, revokedReason: 'USER_LOGOUT' },
      });
    }
  }

  async logoutAll(userId: string) {
    await this.prisma.session.updateMany({
      where: { userId, isRevoked: false },
      data: { isRevoked: true, revokedReason: 'LOGOUT_ALL_DEVICES' },
    });
    await this.audit.log({
      actorUserId: userId,
      action: 'AUTH_LOGOUT_ALL',
      resourceType: 'Session',
    });
  }

  private async issueSessionTokens(
    user: {
      id: string;
      email: string | null;
      phone: string | null;
      fullName: string;
      mfaEnabled: boolean;
      roles: Array<{ role: { code: RoleCode } }>;
      doctorProfile?: { isVerifiedByAdmin: boolean } | null;
    },
    clientType: 'web' | 'mobile',
    ip?: string,
    userAgent?: string,
  ): Promise<TokenBundle> {
    const rawRefresh = this.crypto.randomToken(48);
    await this.prisma.session.create({
      data: {
        userId: user.id,
        clientType,
        ipHash: ip ? this.crypto.sha256(ip) : null,
        userAgent: userAgent?.slice(0, 200),
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
        refreshTokens: {
          create: {
            tokenHash: this.crypto.sha256(rawRefresh),
            expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
          },
        },
      },
    });
    const userDto = this.toAuthenticatedUser(user);
    const accessToken = await this.signAccessToken(userDto);
    return {
      accessToken,
      refreshToken: rawRefresh,
      csrfToken: this.crypto.randomToken(24),
      user: userDto,
    };
  }

  async getSessionFromAccessToken(token?: string): Promise<AuthenticatedUser | null> {
    if (!token) return null;
    try {
      const secret = process.env.JWT_ACCESS_SECRET || 'dev-only-access-secret-minimum-32-chars';
      const payload = await this.jwt.verifyAsync<{ sub: string }>(token, { secret });
      if (!payload?.sub) return null;
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        include: {
          roles: { include: { role: true } },
          doctorProfile: { select: { isVerifiedByAdmin: true } },
        },
      });
      if (!user || !user.isActive || user.deletedAt) return null;
      return this.toAuthenticatedUser(user);
    } catch {
      return null;
    }
  }

  private async signAccessToken(user: AuthenticatedUser): Promise<string> {
    const secret = process.env.JWT_ACCESS_SECRET || 'dev-only-access-secret-minimum-32-chars';
    return this.jwt.signAsync(
      {
        sub: user.id,
        email: user.email,
        phone: user.phone,
        fullName: user.fullName,
        roles: user.roles,
        mfaEnabled: user.mfaEnabled,
        isVerifiedDoctor: user.isVerifiedDoctor,
      },
      { secret, expiresIn: ACCESS_TTL_SECONDS },
    );
  }

  private toAuthenticatedUser(user: {
    id: string;
    email: string | null;
    phone: string | null;
    fullName: string;
    mfaEnabled: boolean;
    roles: Array<{ role: { code: RoleCode } }>;
    doctorProfile?: { isVerifiedByAdmin: boolean } | null;
  }): AuthenticatedUser {
    return {
      id: user.id,
      email: user.email,
      phone: user.phone,
      fullName: user.fullName,
      roles: user.roles.map((r) => r.role.code),
      mfaEnabled: user.mfaEnabled,
      isVerifiedDoctor: user.doctorProfile?.isVerifiedByAdmin ?? false,
    };
  }
}
