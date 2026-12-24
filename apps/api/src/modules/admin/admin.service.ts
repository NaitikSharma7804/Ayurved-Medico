import { Injectable, NotFoundException } from '@nestjs/common';
import type { RoleCode } from '@prisma/client';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';
import { ResponseCacheService } from '../../common/cache.service';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly cache: ResponseCacheService,
  ) {}

  listUsers() {
    return this.prisma.user.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        isActive: true,
        mfaEnabled: true,
        createdAt: true,
        roles: { include: { role: { select: { code: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async assignRole(targetUserId: string, roleCode: RoleCode, actor: AuthenticatedUser) {
    const role = await this.prisma.role.findUniqueOrThrow({ where: { code: roleCode } });
    await this.prisma.userRole.upsert({
      where: { userId_roleId: { userId: targetUserId, roleId: role.id } },
      update: {},
      create: { userId: targetUserId, roleId: role.id },
    });
    await this.audit.log({
      actorUserId: actor.id,
      actorRoles: actor.roles,
      action: 'USER_ROLE_ASSIGNED',
      resourceType: 'User',
      resourceId: targetUserId,
      metadata: { roleCode },
    });
    return { assigned: true, userId: targetUserId, role: roleCode };
  }

  async verifyDoctor(doctorId: string, verified: boolean, actor: AuthenticatedUser) {
    const doc = await this.prisma.doctorProfile.findUnique({ where: { id: doctorId } });
    if (!doc) throw new NotFoundException('Doctor profile not found');
    const updated = await this.prisma.doctorProfile.update({
      where: { id: doctorId },
      data: {
        isVerifiedByAdmin: verified,
        verifiedAt: verified ? new Date() : null,
        verifiedByUserId: verified ? actor.id : null,
      },
    });
    await this.audit.log({
      actorUserId: actor.id,
      actorRoles: actor.roles,
      action: verified ? 'DOCTOR_VERIFIED' : 'DOCTOR_UNVERIFIED',
      resourceType: 'DoctorProfile',
      resourceId: doctorId,
    });
    return updated;
  }

  listSettings() {
    return this.prisma.siteSetting.findMany({ orderBy: { key: 'asc' } });
  }

  async updateSetting(key: string, value: string, actor: AuthenticatedUser) {
    const updated = await this.prisma.siteSetting.upsert({
      where: { key },
      update: { value, updatedBy: actor.id },
      create: { key, value, updatedBy: actor.id },
    });
    if (key === 'PHARMACY_STORE_LIVE' || key === 'COD_ENABLED') {
      this.cache.delByPrefix('pharmacy:');
    }
    await this.audit.log({
      actorUserId: actor.id,
      actorRoles: actor.roles,
      action: 'SITE_SETTING_UPDATED',
      resourceType: 'SiteSetting',
      resourceId: key,
      metadata: { value },
    });
    return updated;
  }

  listAuditLogs(limit = 100) {
    return this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 500),
    });
  }

  listEnquiries() {
    return this.prisma.admissionEnquiry.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  listNotificationTemplates() {
    return this.prisma.notificationTemplate.findMany({ orderBy: { code: 'asc' } });
  }
}
