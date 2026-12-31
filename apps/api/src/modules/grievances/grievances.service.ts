import { Injectable, NotFoundException } from '@nestjs/common';
import type { CommitteeType, GrievanceStatus } from '@prisma/client';
import * as crypto from 'crypto';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';

@Injectable()
export class GrievancesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async submit(
    input: {
      committee: CommitteeType;
      subject: string;
      description: string;
      isAnonymous: boolean;
      contactEmail?: string;
      contactPhone?: string;
    },
    userId?: string,
  ) {
    const ticketNo = `GRV-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const grievance = await this.prisma.grievance.create({
      data: {
        ticketNo,
        userId: input.isAnonymous ? null : userId ?? null,
        committee: input.committee,
        subject: input.subject,
        description: input.description,
        isAnonymous: input.isAnonymous,
        contactEmail: input.isAnonymous ? null : input.contactEmail || null,
        contactPhone: input.isAnonymous ? null : input.contactPhone || null,
      },
      select: { ticketNo: true, committee: true, status: true, createdAt: true },
    });
    return grievance;
  }

  async track(ticketNo: string) {
    const found = await this.prisma.grievance.findUnique({
      where: { ticketNo },
      select: { ticketNo: true, committee: true, status: true, createdAt: true, updatedAt: true },
    });
    if (!found) throw new NotFoundException('Ticket not found');
    return found;
  }

  listForUser(userId: string) {
    return this.prisma.grievance.findMany({
      where: { userId },
      select: {
        id: true,
        ticketNo: true,
        committee: true,
        subject: true,
        description: true,
        status: true,
        resolution: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  listForAdmin() {
    return this.prisma.grievance.findMany({ orderBy: { createdAt: 'desc' }, take: 100 });
  }

  async updateStatus(id: string, status: GrievanceStatus, resolution: string | undefined, actorId: string) {
    const updated = await this.prisma.grievance.update({
      where: { id },
      data: { status, resolution },
    });
    await this.audit.log({
      actorUserId: actorId,
      action: 'GRIEVANCE_UPDATED',
      resourceType: 'Grievance',
      resourceId: id,
      metadata: { status },
    });
    return updated;
  }
}
