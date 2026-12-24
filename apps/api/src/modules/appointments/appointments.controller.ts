import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { createAppointmentSchema } from '@pamch/schemas';
import type { AppointmentStatus } from '@prisma/client';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { CurrentUser, Public, Roles } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod.pipe';
import { AppointmentsService } from './appointments.service';

@ApiTags('Appointments')
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Public()
  @Get('slots')
  slots(
    @Query('departmentId') departmentId?: string,
    @Query('teleconsult') teleconsult?: string,
  ) {
    return this.appointments.listAvailableSlots(departmentId, teleconsult === 'true');
  }

  @Roles('PATIENT', 'DOCTOR', 'RECEPTIONIST', 'COLLEGE_ADMIN', 'SUPER_ADMIN')
  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.appointments.listScoped(user);
  }

  @Roles('PATIENT', 'RECEPTIONIST', 'COLLEGE_ADMIN', 'SUPER_ADMIN')
  @Post()
  book(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createAppointmentSchema))
    body: {
      slotId: string;
      familyMemberId?: string | null;
      reason?: string;
      isTeleconsultation: boolean;
    },
  ) {
    return this.appointments.bookAppointment(user, body);
  }

  @Roles('RECEPTIONIST', 'DOCTOR', 'COLLEGE_ADMIN', 'SUPER_ADMIN')
  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() body: { status: AppointmentStatus },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.appointments.updateQueueStatus(id, body.status, user);
  }
}
