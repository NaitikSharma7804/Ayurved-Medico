import { Body, Controller, Get, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { emailLoginSchema, otpRequestSchema, createOtpVerifySchema } from '@pamch/schemas';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { CurrentUser, Public, SkipCsrf } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod.pipe';
import { AuthService, type TokenBundle } from './auth.service';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  private setAuthCookies(res: Response, bundle: TokenBundle) {
    const secure = process.env.COOKIE_SECURE === 'true';
    res.cookie('pamch_access', bundle.accessToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000,
      path: '/',
    });
    res.cookie('pamch_refresh', bundle.refreshToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      maxAge: 14 * 24 * 60 * 60 * 1000,
      path: '/api/v1/auth',
    });
    res.cookie('pamch_csrf', bundle.csrfToken, {
      httpOnly: false,
      secure,
      sameSite: 'lax',
      maxAge: 14 * 24 * 60 * 60 * 1000,
      path: '/',
    });
  }

  @Public()
  @SkipCsrf()
  @Post('otp/request')
  async requestOtp(
    @Body(new ZodValidationPipe(otpRequestSchema)) body: { phone: string },
    @Req() req: Request,
  ) {
    return this.auth.requestOtp(body.phone, req.ip);
  }

  @Public()
  @SkipCsrf()
  @Post('otp/verify')
  async verifyOtp(
    @Body(new ZodValidationPipe(createOtpVerifySchema(
      process.env.NODE_ENV === 'development' && process.env.SMS_PROVIDER === 'firebase' &&
      process.env.FIREBASE_TEST_PHONES === 'true',
      process.env.SMS_PROVIDER === 'firebase' ? Number(process.env.CALL_TEST_EXPIRES) : 0,
      process.env.NEXT_PUBLIC_FIREBASE_TEST_ONLY === 'true'
        ? process.env.NEXT_PUBLIC_FIREBASE_TEST_NUMBER : undefined
    )))
    body: {
      phone: string;
      code?: string;
      idToken?: string;
      fullName?: string;
      email?: string;
      ageYears?: number;
      city?: string;
      state?: string;
      district?: string;
      clientType: 'web' | 'mobile';
    },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const bundle = await this.auth.verifyOtp(
      body.phone,
      body.code ?? '',
      body.clientType,
      {
        fullName: body.fullName,
        email: body.email,
        ageYears: body.ageYears,
        city: body.city,
        state: body.state,
        district: body.district,
      },
      req.ip,
      req.headers['user-agent'],
      body.idToken,
    );
    if ('registrationRequired' in bundle) return bundle;
    if (body.clientType === 'web') {
      this.setAuthCookies(res, bundle);
      return { user: bundle.user, csrfToken: bundle.csrfToken };
    }
    return bundle;
  }

  @Public()
  @SkipCsrf()
  @Post('login')
  async login(
    @Body(new ZodValidationPipe(emailLoginSchema))
    body: {
      email: string;
      password: string;
      totpCode?: string;
      recoveryCode?: string;
      clientType: 'web' | 'mobile';
    },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.loginWithEmail(
      body.email,
      body.password,
      body.clientType,
      body.totpCode,
      body.recoveryCode,
      req.ip,
      req.headers['user-agent'],
    );
    if ('mfaRequired' in result) return result;
    if (body.clientType === 'web') {
      this.setAuthCookies(res, result);
      return { user: result.user, csrfToken: result.csrfToken };
    }
    return result;
  }

  @Public()
  @SkipCsrf()
  @Post('refresh')
  async refresh(
    @Req() req: Request,
    @Body() body: { refreshToken?: string; clientType?: 'web' | 'mobile' },
    @Res({ passthrough: true }) res: Response,
  ) {
    const raw = (req.cookies?.pamch_refresh as string | undefined) || body?.refreshToken;
    if (!raw) throw new UnauthorizedException('Refresh token missing');
    const bundle = await this.auth.rotateRefreshToken(raw, req.ip, req.headers['user-agent']);
    if (body?.clientType === 'mobile') return bundle;
    this.setAuthCookies(res, bundle);
    return { user: bundle.user, csrfToken: bundle.csrfToken };
  }

  @Public()
  @SkipCsrf()
  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logoutByRefresh(req.cookies?.pamch_refresh as string | undefined);
    res.clearCookie('pamch_access', { path: '/' });
    res.clearCookie('pamch_refresh', { path: '/api/v1/auth' });
    res.clearCookie('pamch_csrf', { path: '/' });
    return { loggedOut: true };
  }

  @Post('logout-all')
  async logoutAll(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.auth.logoutAll(user.id);
    res.clearCookie('pamch_access', { path: '/' });
    res.clearCookie('pamch_refresh', { path: '/api/v1/auth' });
    return { loggedOutAll: true };
  }

  @Get('sessions')
  async sessions(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.listSessions(user.id);
  }

  @Public()
  @Get('session')
  async session(@Req() req: Request) {
    const access = req.cookies?.pamch_access as string | undefined;
    const hasRefresh = Boolean(req.cookies?.pamch_refresh);
    const user = await this.auth.getSessionFromAccessToken(access);
    return {
      authenticated: Boolean(user),
      hasRefresh,
      user,
    };
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return { user };
  }

  @Post('mfa/setup')
  setupMfa(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.setupMfa(user.id);
  }

  @Post('mfa/verify')
  verifyMfa(@CurrentUser() user: AuthenticatedUser, @Body() body: { totpCode: string }) {
    return this.auth.verifyAndEnableMfa(user.id, body.totpCode);
  }
}
