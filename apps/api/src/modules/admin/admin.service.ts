import { Injectable, NotFoundException } from '@nestjs/common';
import type { RoleCode } from '@prisma/client';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';
import { ResponseCacheService } from '../../common/cache.service';
import { getControlledModeFlags } from '../../common/controlled-mode';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly cache: ResponseCacheService,
  ) {}

  /**
   * Aggregate management analytics using real DB data ONLY (zero identifiable patient medical info).
   * Supports rolling `days` window OR explicit ISO `from` / `to` date bounds.
   */
  async getAnalytics(days = 30, from?: string, to?: string) {
    const windowDays = Math.min(Math.max(Number.isFinite(days) ? Math.floor(days) : 30, 1), 365);
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setUTCHours(0, 0, 0, 0);
    const parsedFrom = from ? new Date(from) : null;
    const parsedTo = to ? new Date(to) : null;
    const rangeStart =
      parsedFrom && !Number.isNaN(parsedFrom.getTime())
        ? parsedFrom
        : new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);
    const rangeEnd =
      parsedTo && !Number.isNaN(parsedTo.getTime()) ? parsedTo : now;
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAhead = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const createdAtFilter = { gte: rangeStart, lte: rangeEnd };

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
      windowOrders,
      windowOrderItems,
    ] = await Promise.all([
      this.prisma.patientProfile.count({ where: { deletedAt: null } }),
      this.prisma.patientProfile.count({
        where: { deletedAt: null, createdAt: { gte: startOfToday } },
      }),
      this.prisma.consultation.count({ where: { createdAt: createdAtFilter } }),
      this.prisma.consultation.count({ where: { status: 'WAITING' } }),
      this.prisma.consultation.count({ where: { status: 'ACTIVE' } }),
      this.prisma.consultation.count({
        where: { status: 'COMPLETED', createdAt: createdAtFilter },
      }),
      this.prisma.order.count({ where: { createdAt: createdAtFilter } }),
      this.prisma.order.count({
        where: { status: { in: ['PENDING_RX_REVIEW', 'RX_APPROVED', 'PAID', 'PACKED'] } },
      }),
      this.prisma.order.count({ where: { status: 'DELIVERED', createdAt: createdAtFilter } }),
      this.prisma.order.count({ where: { status: 'CANCELLED', createdAt: createdAtFilter } }),
      this.prisma.order.aggregate({
        _sum: { totalPaise: true },
        where: {
          createdAt: createdAtFilter,
          status: { notIn: ['CANCELLED', 'REFUNDED', 'RX_REJECTED'] },
        },
      }),
      this.prisma.refund.count({ where: { createdAt: createdAtFilter } }),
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
      this.prisma.order.findMany({
        where: { createdAt: createdAtFilter },
        select: {
          status: true,
          paymentMethod: true,
          city: true,
          state: true,
          totalPaise: true,
          createdAt: true,
        },
        take: 1000,
      }),
      this.prisma.orderItem.findMany({
        where: { order: { createdAt: createdAtFilter, status: { notIn: ['CANCELLED', 'REFUNDED'] } } },
        select: { productName: true, quantity: true },
        take: 2000,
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

    const statusBreakdown: Record<string, number> = {};
    const paymentBreakdown: Record<string, number> = {};
    const cityMap = new Map<string, { city: string; state: string; orders: number }>();
    const dailySalesMap = new Map<string, number>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      dailySalesMap.set(d.toISOString().slice(0, 10), 0);
    }
    for (const o of windowOrders) {
      statusBreakdown[o.status] = (statusBreakdown[o.status] || 0) + 1;
      paymentBreakdown[o.paymentMethod] = (paymentBreakdown[o.paymentMethod] || 0) + 1;
      const ck = `${o.city.trim().toLowerCase()}|${o.state.trim().toLowerCase()}`;
      const existing = cityMap.get(ck);
      if (existing) existing.orders += 1;
      else cityMap.set(ck, { city: o.city.trim() || 'Unknown', state: o.state.trim() || '—', orders: 1 });
      const dk = o.createdAt.toISOString().slice(0, 10);
      if (dailySalesMap.has(dk) && !['CANCELLED', 'REFUNDED', 'RX_REJECTED'].includes(o.status)) {
        dailySalesMap.set(dk, (dailySalesMap.get(dk) || 0) + o.totalPaise);
      }
    }

    const medMap = new Map<string, number>();
    for (const it of windowOrderItems) {
      medMap.set(it.productName, (medMap.get(it.productName) || 0) + it.quantity);
    }

    const revenuePaise = revenueAgg._sum.totalPaise ?? 0;
    const validOrders = Math.max(0, ordersTotal - ordersCancelled);
    const avgOrderValuePaise = validOrders > 0 ? Math.round(revenuePaise / validOrders) : 0;
    const completionRatePct =
      consultationsTotal > 0 ? Math.round((consultationsCompleted / consultationsTotal) * 100) : 0;
    const flags = getControlledModeFlags();
    const simulatedMode =
      flags.controlledTestingMode ||
      flags.simulatedPayments ||
      flags.simulatedShipping ||
      !flags.realFulfilment ||
      !process.env.RAZORPAY_KEY_ID ||
      process.env.RAZORPAY_KEY_ID === 'rzp_test_placeholder';

    return {
      windowDays,
      rangeStart: rangeStart.toISOString(),
      rangeEnd: rangeEnd.toISOString(),
      generatedAt: now.toISOString(),
      simulatedMode,
      patients: { total: patientsTotal, today: patientsToday },
      consultations: {
        totalInWindow: consultationsTotal,
        waiting: consultationsWaiting,
        active: consultationsActive,
        completedInWindow: consultationsCompleted,
        completionRatePct,
      },
      orders: {
        totalInWindow: ordersTotal,
        pending: ordersPending,
        deliveredInWindow: ordersDelivered,
        cancelledInWindow: ordersCancelled,
        revenuePaise,
        avgOrderValuePaise,
        refundsInWindow: refundsCount,
        statusBreakdown,
        paymentBreakdown,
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
      topCities: Array.from(cityMap.values())
        .sort((a, b) => b.orders - a.orders)
        .slice(0, 8),
      popularMedicines: Array.from(medMap.entries())
        .map(([productName, quantity]) => ({ productName, quantity }))
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 8),
      dailyConsultations: Array.from(dayBuckets.entries()).map(([date, count]) => ({
        date,
        count,
      })),
      dailySalesPaise: Array.from(dailySalesMap.entries()).map(([date, revenuePaise]) => ({
        date,
        revenuePaise,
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
    const flags = getControlledModeFlags();
    const isSimulated =
      flags.controlledTestingMode ||
      flags.simulatedPayments ||
      flags.simulatedShipping ||
      !flags.realFulfilment ||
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
