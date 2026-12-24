import { Injectable, NotFoundException } from '@nestjs/common';
import type { AttendanceStatus } from '@prisma/client';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';

@Injectable()
export class PortalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async studentDashboard(userId: string) {
    const student = await this.prisma.studentProfile.findUnique({
      where: { userId },
      include: {
        attendance: { include: { course: { select: { code: true, titleEn: true } } }, orderBy: { date: 'desc' }, take: 50 },
        results: { include: { course: { select: { code: true, titleEn: true } } } },
      },
    });
    if (!student) throw new NotFoundException('Student profile not found');
    const notices = await this.prisma.notice.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { publishedAt: 'desc' },
      take: 10,
    });
    const courses = await this.prisma.course.findMany({
      where: { bamsYear: student.currentYear },
    });
    return { student, courses, notices };
  }

  async facultyDashboard(userId: string) {
    const staff = await this.prisma.staffProfile.findUnique({
      where: { userId },
      include: { department: { include: { courses: true } } },
    });
    if (!staff) throw new NotFoundException('Faculty/staff profile not found');
    const notices = await this.prisma.notice.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { publishedAt: 'desc' },
      take: 10,
    });
    return { staff, courses: staff.department?.courses ?? [], notices };
  }

  async markAttendance(
    actor: AuthenticatedUser,
    input: { courseId: string; date: string; records: Array<{ studentId: string; status: AttendanceStatus }> },
  ) {
    const dateObj = new Date(input.date);
    await this.prisma.$transaction(
      input.records.map((r) =>
        this.prisma.attendance.upsert({
          where: {
            studentId_courseId_date: { studentId: r.studentId, courseId: input.courseId, date: dateObj },
          },
          update: { status: r.status, markedBy: actor.id },
          create: {
            studentId: r.studentId,
            courseId: input.courseId,
            date: dateObj,
            status: r.status,
            markedBy: actor.id,
          },
        }),
      ),
    );
    await this.audit.log({
      actorUserId: actor.id,
      actorRoles: actor.roles,
      action: 'ATTENDANCE_MARKED',
      resourceType: 'Course',
      resourceId: input.courseId,
      metadata: { date: input.date, count: input.records.length },
    });
    return { saved: input.records.length };
  }
}
