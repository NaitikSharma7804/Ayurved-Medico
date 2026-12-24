import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AppointmentStatus } from '@prisma/client';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  listAvailableSlots(departmentId?: string, teleconsultOnly?: boolean) {
    return this.prisma.slot.findMany({
      where: {
        isBooked: false,
        startsAt: { gt: new Date() },
        ...(departmentId ? { departmentId } : {}),
        ...(teleconsultOnly ? { isTeleconsultation: true } : {}),
      },
      include: {
        department: { select: { nameEn: true, nameHi: true, slug: true } },
        doctor: {
          select: {
            id: true,
            qualification: true,
            registrationNo: true,
            isVerifiedByAdmin: true,
            user: { select: { fullName: true } },
          },
        },
      },
      orderBy: { startsAt: 'asc' },
      take: 50,
    });
  }

  async bookAppointment(
    user: AuthenticatedUser,
    input: {
      slotId: string;
      familyMemberId?: string | null;
      reason?: string;
      isTeleconsultation: boolean;
    },
  ) {
    const patient = await this.prisma.patientProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id },
    });

    if (input.familyMemberId) {
      const member = await this.prisma.familyMember.findUnique({
        where: { id: input.familyMemberId },
      });
      if (!member || member.patientId !== patient.id) {
        throw new ForbiddenException('Family member does not belong to your account');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const slot = await tx.slot.findUnique({ where: { id: input.slotId } });
      if (!slot) throw new NotFoundException('Slot not found');
      if (slot.isBooked) throw new ConflictException('Slot is already booked');

      await tx.slot.update({ where: { id: slot.id }, data: { isBooked: true } });

      // Teleconsultations are ALWAYS free (₹0)
      const feePaise = input.isTeleconsultation || slot.isTeleconsultation ? 0 : slot.feePaise;
      const queueToken = (await tx.appointment.count({ where: { doctorId: slot.doctorId } })) + 1;

      const appointment = await tx.appointment.create({
        data: {
          slotId: slot.id,
          patientId: patient.id,
          familyMemberId: input.familyMemberId ?? null,
          doctorId: slot.doctorId,
          reason: input.reason ?? null,
          isTeleconsultation: input.isTeleconsultation || slot.isTeleconsultation,
          queueToken,
          feePaise,
        },
      });
      return appointment;
    });
  }

  /**
   * Role-scoped appointment list. Receptionists never see clinical notes or prescriptions.
   */
  async listScoped(user: AuthenticatedUser) {
    const isReceptionOrAdmin = user.roles.some((r) =>
      ['RECEPTIONIST', 'COLLEGE_ADMIN', 'SUPER_ADMIN'].includes(r),
    );
    const baseSelect = {
      id: true,
      slotId: true,
      status: true,
      queueToken: true,
      isTeleconsultation: true,
      feePaise: true,
      reason: true,
      createdAt: true,
      slot: { select: { startsAt: true, endsAt: true, department: { select: { nameEn: true } } } },
      doctor: { select: { id: true, qualification: true, user: { select: { fullName: true } } } },
      patient: { select: { user: { select: { fullName: true } } } },
    };

    if (isReceptionOrAdmin) {
      return this.prisma.appointment.findMany({
        select: baseSelect,
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
    }

    if (user.roles.includes('DOCTOR')) {
      const doctor = await this.prisma.doctorProfile.findUnique({ where: { userId: user.id } });
      if (!doctor) return [];
      return this.prisma.appointment.findMany({
        where: { doctorId: doctor.id },
        select: baseSelect,
        orderBy: { createdAt: 'desc' },
      });
    }

    const patient = await this.prisma.patientProfile.findUnique({ where: { userId: user.id } });
    if (!patient) return [];
    return this.prisma.appointment.findMany({
      where: { patientId: patient.id },
      select: baseSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateQueueStatus(id: string, status: AppointmentStatus, user: AuthenticatedUser) {
    const appt = await this.prisma.appointment.findUnique({ where: { id } });
    if (!appt) throw new NotFoundException('Appointment not found');

    if (
      user.roles.includes('DOCTOR') &&
      !user.roles.some((r) => ['RECEPTIONIST', 'COLLEGE_ADMIN', 'SUPER_ADMIN'].includes(r))
    ) {
      const doc = await this.prisma.doctorProfile.findUnique({ where: { userId: user.id } });
      if (!doc || appt.doctorId !== doc.id) {
        throw new ForbiddenException('You can only update your own appointments');
      }
    }

    const allowed: AppointmentStatus[] = [
      'BOOKED',
      'CHECKED_IN',
      'IN_CONSULTATION',
      'COMPLETED',
      'CANCELLED',
      'NO_SHOW',
    ];
    if (!allowed.includes(status)) throw new BadRequestException('Invalid status');

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: { status },
      select: { id: true, status: true, queueToken: true, updatedAt: true },
    });
    await this.audit.log({
      actorUserId: user.id,
      actorRoles: user.roles,
      action: 'APPOINTMENT_STATUS_UPDATED',
      resourceType: 'Appointment',
      resourceId: id,
      metadata: { status },
    });
    return updated;
  }
}
