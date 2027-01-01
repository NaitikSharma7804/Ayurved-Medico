import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { isExternalNotificationsAllowed } from '../../common/controlled-mode';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(userId: string, limit = 30) {
    const take = Math.min(Math.max(Number.isFinite(limit) ? Math.floor(limit) : 30, 1), 100);
    return this.prisma.notification.findMany({
      where: { userId },
      select: {
        id: true,
        channel: true,
        title: true,
        body: true,
        readAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take,
    });
  }

  async unreadCount(userId: string) {
    const count = await this.prisma.notification.count({
      where: { userId, readAt: null },
    });
    return { unreadCount: count };
  }

  async markRead(notificationId: string, userId: string) {
    const row = await this.prisma.notification.findUnique({
      where: { id: notificationId },
      select: { id: true, userId: true, readAt: true },
    });
    if (!row) throw new NotFoundException('Notification not found');
    if (row.userId !== userId) {
      throw new ForbiddenException('You can only update your own notifications');
    }
    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { readAt: row.readAt ?? new Date() },
      select: { id: true, readAt: true },
    });
  }

  async markAllRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { markedRead: result.count };
  }

  /**
   * Non-blocking helper to insert an in-app notification without exposing medical details.
   */
  async createSafe(userId: string, title: string, body: string, channel = 'IN_APP') {
    try {
      await this.prisma.notification.create({
        data: { userId, channel, title: title.slice(0, 120), body: body.slice(0, 400) },
      });
    } catch {
      // Never break core transaction if secondary notification write fails.
    }
  }

  /**
   * Central safety gate for outbound SMS, WhatsApp, and email adapters.
   * Always blocked while CONTROLLED_TESTING_MODE is active or ALLOW_EXTERNAL_NOTIFICATIONS != true.
   */
  async dispatchExternalBlockedCheck(channel: 'SMS' | 'WHATSAPP' | 'EMAIL', recipientMask: string) {
    if (!isExternalNotificationsAllowed()) {
      return {
        delivered: false,
        blocked: true,
        channel,
        recipientMask,
        reason: 'EXTERNAL_NOTIFICATIONS_DISABLED',
      };
    }
    return {
      delivered: false,
      blocked: true,
      channel,
      recipientMask,
      reason: 'EXTERNAL_PROVIDER_NOT_CONFIGURED',
    };
  }
}
