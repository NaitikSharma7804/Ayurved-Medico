import { Injectable } from '@nestjs/common';
import type { ConsentPurpose } from '@pamch/shared-types';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';
import { CryptoService } from '../../common/crypto.service';

@Injectable()
export class PrivacyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly crypto: CryptoService,
  ) {}

  listConsents(userId: string) {
    return this.prisma.consent.findMany({
      where: { userId },
      orderBy: { grantedAt: 'desc' },
    });
  }

  async recordConsent(
    userId: string,
    input: {
      purpose: ConsentPurpose;
      policyVersion: string;
      granted: boolean;
      guardianName?: string;
      guardianRelation?: string;
    },
    ip?: string,
  ) {
    const consent = await this.prisma.consent.create({
      data: {
        userId,
        purpose: input.purpose,
        policyVersion: input.policyVersion,
        granted: input.granted,
        guardianName: input.guardianName,
        guardianRelation: input.guardianRelation,
        withdrawnAt: input.granted ? null : new Date(),
        ipHash: ip ? this.crypto.sha256(ip) : null,
      },
    });
    await this.audit.log({
      actorUserId: userId,
      action: input.granted ? 'DPDP_CONSENT_GRANTED' : 'DPDP_CONSENT_WITHDRAWN',
      resourceType: 'Consent',
      resourceId: consent.id,
      metadata: { purpose: input.purpose, policyVersion: input.policyVersion },
    });
    return consent;
  }

  async exportMyData(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        preferredLocale: true,
        createdAt: true,
        consents: true,
        patientProfile: {
          include: {
            familyMembers: true,
            appointments: true,
            orders: { include: { items: true } },
          },
        },
      },
    });
    await this.audit.log({
      actorUserId: userId,
      action: 'DPDP_DATA_EXPORT',
      resourceType: 'User',
      resourceId: userId,
    });
    return { exportedAt: new Date().toISOString(), data: user };
  }

  /**
   * In-app account deletion / erasure (DPDP Act + Play/App Store requirement).
   * Soft-deletes user, revokes all sessions, retains anonymized legally mandated medical/tax logs.
   */
  async deleteAccount(userId: string) {
    await this.prisma.$transaction([
      this.prisma.session.updateMany({
        where: { userId },
        data: { isRevoked: true, revokedReason: 'ACCOUNT_DELETION' },
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: {
          isActive: false,
          deletedAt: new Date(),
          fullName: 'Deleted User',
          email: null,
          phone: null,
          passwordHash: null,
        },
      }),
    ]);
    await this.audit.log({
      actorUserId: userId,
      action: 'DPDP_ACCOUNT_ERASURE',
      resourceType: 'User',
      resourceId: userId,
    });
    return {
      deleted: true,
      note: 'Account deactivated and personal identifiers removed. Legally mandated clinical/invoice records are retained securely as required by law.',
    };
  }
}
