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

  /**
   * Aggregate management analytics using real DB data ONLY (zero identifiable patient medical info).
   */
  async getAnalytics(days = 30) {
    const windowDays = Math.min(Math.max(Number.isFinite(days) ? Math.floor(days) : 30, 1), 365);
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setUTCHours(0, 0, 0, 0);
    const rangeStart = new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAhead = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const [
      patientsTotal,
      patientsToday,
      consultationsTotal,
      consultationsWaiting,
      consultationsActive,
      consultationsCompleted,
      ordersTotal,
      ordersPending,
      ordersDelivered,
      ordersCancelled,
      revenueAgg,
      refundsCount,
      productsTotal,
      lowStockCount,
      expiringSoonCount,
      doctorsTotal,
      doctorsVerified,
      recentConsults,
    ] = await Promise.all([
      this.prisma.patientProfile.count({ where: { deletedAt: null } }),
      this.prisma.patientProfile.count({
        where: { deletedAt: null, createdAt: { gte: startOfToday } },
      }),
      this.prisma.consultation.count({ where: { createdAt: { gte: rangeStart } } }),
      this.prisma.consultation.count({ where: { status: 'WAITING' } }),
      this.prisma.consultation.count({ where: { status: 'ACTIVE' } }),
      this.prisma.consultation.count({
        where: { status: 'COMPLETED', createdAt: { gte: rangeStart } },
      }),
      this.prisma.order.count({ where: { createdAt: { gte: rangeStart } } }),
      this.prisma.order.count({
        where: { status: { in: ['PENDING_RX_REVIEW', 'RX_APPROVED', 'PAID', 'PACKED'] } },
      }),
      this.prisma.order.count({ where: { status: 'DELIVERED', createdAt: { gte: rangeStart } } }),
      this.prisma.order.count({ where: { status: 'CANCELLED', createdAt: { gte: rangeStart } } }),
      this.prisma.order.aggregate({
        _sum: { totalPaise: true },
        where: {
          createdAt: { gte: rangeStart },
          status: { notIn: ['CANCELLED', 'REFUNDED', 'RX_REJECTED'] },
        },
      }),
      this.prisma.refund.count({ where: { createdAt: { gte: rangeStart } } }),
      this.prisma.product.count({ where: { deletedAt: null } }),
      this.prisma.batch.count({ where: { isRecalled: false, availableQty: { lte: 10 } } }),
      this.prisma.batch.count({
        where: {
          isRecalled: false,
          availableQty: { gt: 0 },
          expiryDate: { gt: now, lte: thirtyDaysAhead },
        },
      }),
      this.prisma.doctorProfile.count(),
      this.prisma.doctorProfile.count({ where: { isVerifiedByAdmin: true } }),
      this.prisma.consultation.findMany({
        where: { createdAt: { gte: sevenDaysAgo } },
        select: { createdAt: true },
      }),
    ]);

    const dayBuckets = new Map<string, number>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      dayBuckets.set(d.toISOString().slice(0, 10), 0);
    }
    for (const c of recentConsults) {
      const key = c.createdAt.toISOString().slice(0, 10);
      if (dayBuckets.has(key)) dayBuckets.set(key, (dayBuckets.get(key) || 0) + 1);
    }

    return {
      windowDays,
      generatedAt: now.toISOString(),
      patients: { total: patientsTotal, today: patientsToday },
      consultations: {
        totalInWindow: consultationsTotal,
        waiting: consultationsWaiting,
        active: consultationsActive,
        completedInWindow: consultationsCompleted,
      },
      orders: {
        totalInWindow: ordersTotal,
        pending: ordersPending,
        deliveredInWindow: ordersDelivered,
        cancelledInWindow: ordersCancelled,
        revenuePaise: revenueAgg._sum.totalPaise ?? 0,
        refundsInWindow: refundsCount,
      },
      inventory: {
        productsTotal,
        lowStockCount,
        expiringSoonCount,
      },
      doctors: {
        total: doctorsTotal,
        verified: doctorsVerified,
      },
      dailyConsultations: Array.from(dayBuckets.entries()).map(([date, count]) => ({
        date,
        count,
      })),
    };
  }

  /**
   * Exports aggregate order summary CSV (zero clinical notes or identifiable health data).
   * Audit-logged on every export.
   */
  async exportOrdersCsv(days = 30, actor: AuthenticatedUser): Promise<string> {
    const windowDays = Math.min(Math.max(Number.isFinite(days) ? Math.floor(days) : 30, 1), 365);
    const rangeStart = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);
    const orders = await this.prisma.order.findMany({
      where: { createdAt: { gte: rangeStart } },
      select: {
        orderNumber: true,
        status: true,
        paymentMethod: true,
        subtotalPaise: true,
        taxPaise: true,
        shippingPaise: true,
        totalPaise: true,
        city: true,
        state: true,
        pincode: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 2000,
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRoles: actor.roles,
      action: 'ORDERS_CSV_EXPORTED',
      resourceType: 'Order',
      metadata: { windowDays, rowCount: orders.length },
    });

    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = [
      'Order Number',
      'Date (UTC)',
      'Status',
      'Payment Method',
      'Subtotal (INR)',
      'Tax (INR)',
      'Shipping (INR)',
      'Total (INR)',
      'City',
      'State',
      'Pincode',
      'Mode',
    ].join(',');
    const isSimulated =
      process.env.NODE_ENV !== 'production' ||
      process.env.NEXT_PUBLIC_FIREBASE_TEST_ONLY === 'true' ||
      !process.env.RAZORPAY_KEY_ID ||
      process.env.RAZORPAY_KEY_ID === 'rzp_test_placeholder';
    const modeLabel = isSimulated ? 'SIMULATED_TEST' : 'LIVE';
    const rows = orders.map((o) =>
      [
        o.orderNumber,
        o.createdAt.toISOString(),
        o.status,
        o.paymentMethod,
        (o.subtotalPaise / 100).toFixed(2),
        (o.taxPaise / 100).toFixed(2),
        (o.shippingPaise / 100).toFixed(2),
        (o.totalPaise / 100).toFixed(2),
        o.city,
        o.state,
        o.pincode,
        modeLabel,
      ]
        .map(esc)
        .join(','),
    );
    return [header, ...rows].join('\n');
  }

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
