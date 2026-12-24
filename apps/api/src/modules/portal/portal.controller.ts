import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { markAttendanceSchema } from '@pamch/schemas';
import type { AttendanceStatus } from '@prisma/client';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { CurrentUser, Roles } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod.pipe';
import { PortalService } from './portal.service';

@ApiTags('Portal')
@Controller('portal')
export class PortalController {
  constructor(private readonly portal: PortalService) {}

  @Roles('STUDENT')
  @Get('student/dashboard')
  studentDashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.portal.studentDashboard(user.id);
  }

  @Roles('FACULTY')
  @Get('faculty/dashboard')
  facultyDashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.portal.facultyDashboard(user.id);
  }

  @Roles('FACULTY', 'COLLEGE_ADMIN', 'SUPER_ADMIN')
  @Post('faculty/attendance')
  markAttendance(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(markAttendanceSchema))
    body: {
      courseId: string;
      date: string;
      records: Array<{ studentId: string; status: AttendanceStatus }>;
    },
  ) {
    return this.portal.markAttendance(user, body);
  }
}
