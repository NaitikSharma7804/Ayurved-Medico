import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { NotificationsService } from '../src/modules/notifications/notifications.service';
import { AdminService } from '../src/modules/admin/admin.service';
import { ResponseCacheService } from '../src/common/cache.service';

describe('NotificationsService & Chairman Analytics', () => {
  it('blocks marking another user notification as read (IDOR)', async () => {
    const prisma = {
      notification: {
        findUnique: jest.fn().mockResolvedValue({ id: 'n1', userId: 'owner-1', readAt: null }),
      },
    };
    const svc = new NotificationsService(prisma as any);
    await expect(svc.markRead('n1', 'intruder-2')).rejects.toThrow(ForbiddenException);
  });

  it('returns 404 for unknown notification ID', async () => {
    const prisma = { notification: { findUnique: jest.fn().mockResolvedValue(null) } };
    const svc = new NotificationsService(prisma as any);
    await expect(svc.markRead('missing', 'user-1')).rejects.toThrow(NotFoundException);
  });

  it('marks unread notifications read safely for owning user', async () => {
    const prisma = {
      notification: {
        count: jest.fn().mockResolvedValue(3),
        updateMany: jest.fn().mockResolvedValue({ count: 3 }),
      },
    };
    const svc = new NotificationsService(prisma as any);
    await expect(svc.unreadCount('user-1')).resolves.toEqual({ unreadCount: 3 });
    await expect(svc.markAllRead('user-1')).resolves.toEqual({ markedRead: 3 });
  });

  it('aggregates Chairman analytics with top cities, popular medicines, completion rate, and empty states', async () => {
    const prisma = {
      patientProfile: { count: jest.fn().mockResolvedValueOnce(12).mockResolvedValueOnce(2) },
      consultation: {
        count: jest
          .fn()
          .mockResolvedValueOnce(10) // totalInWindow
          .mockResolvedValueOnce(2) // waiting
          .mockResolvedValueOnce(1) // active
          .mockResolvedValueOnce(8), // completed
        findMany: jest.fn().mockResolvedValue([{ createdAt: new Date() }]),
      },
      order: {
        count: jest
          .fn()
          .mockResolvedValueOnce(4) // total
          .mockResolvedValueOnce(1) // pending
          .mockResolvedValueOnce(2) // delivered
          .mockResolvedValueOnce(1), // cancelled
        aggregate: jest.fn().mockResolvedValue({ _sum: { totalPaise: 90000 } }),
        findMany: jest.fn().mockResolvedValue([
          { status: 'DELIVERED', paymentMethod: 'RAZORPAY', city: 'Sri Ganganagar', state: 'Rajasthan', totalPaise: 50000, createdAt: new Date() },
          { status: 'PAID', paymentMethod: 'COD', city: 'Sri Ganganagar', state: 'Rajasthan', totalPaise: 40000, createdAt: new Date() },
          { status: 'CANCELLED', paymentMethod: 'COD', city: 'Abohar', state: 'Punjab', totalPaise: 10000, createdAt: new Date() },
        ]),
      },
      orderItem: {
        findMany: jest.fn().mockResolvedValue([
          { productName: 'Triphala Churna', quantity: 3 },
          { productName: 'Triphala Churna', quantity: 2 },
          { productName: 'Ashwagandha Churna', quantity: 1 },
        ]),
      },
      refund: { count: jest.fn().mockResolvedValue(1) },
      product: { count: jest.fn().mockResolvedValue(16) },
      batch: { count: jest.fn().mockResolvedValueOnce(2).mockResolvedValueOnce(1) },
      doctorProfile: { count: jest.fn().mockResolvedValueOnce(3).mockResolvedValueOnce(3) },
    };
    const svc = new AdminService(prisma as any, { log: jest.fn() } as any, new ResponseCacheService());
    const res = await svc.getAnalytics(30, '2026-12-01', '2026-12-31');

    expect(res.consultations.completionRatePct).toBe(80);
    expect(res.orders.avgOrderValuePaise).toBe(30000);
    expect(res.topCities[0]).toEqual({ city: 'Sri Ganganagar', state: 'Rajasthan', orders: 2 });
    expect(res.popularMedicines[0]).toEqual({ productName: 'Triphala Churna', quantity: 5 });
    expect(res.orders.paymentBreakdown).toEqual({ RAZORPAY: 1, COD: 2 });
  });
});
