import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  clinicalNoteSchema,
  consultationIntakeSchema,
  createPrescriptionSchema,
} from '@pamch/schemas';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { CurrentUser, Public, Roles } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod.pipe';
import { ConsultationsService, type IntakeInput } from './consultations.service';

@ApiTags('Consultations')
@Controller()
export class ConsultationsController {
  constructor(private readonly consultations: ConsultationsService) {}

  @Roles('PATIENT', 'DOCTOR')
  @Get('consultations')
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.consultations.listMine(user);
  }

  @Roles('PATIENT')
  @Post('consultations/intake')
  intake(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(consultationIntakeSchema)) body: IntakeInput,
  ) {
    return this.consultations.submitIntake(user, body);
  }

  @Roles('PATIENT', 'DOCTOR')
  @Get('consultations/:id')
  getOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.consultations.getById(id, user);
  }

  @Roles('PATIENT', 'DOCTOR')
  @Post('consultations/:id/video-token')
  videoToken(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.consultations.issueVideoToken(id, user);
  }

  @Roles('PATIENT', 'DOCTOR')
  @Post('consultations/:id/rtc-signal')
  postRtcSignal(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { type: 'join' | 'offer' | 'answer' | 'ice' | 'bye'; data?: unknown },
  ) {
    return this.consultations.postRtcSignal(id, user, body);
  }

  @Roles('PATIENT', 'DOCTOR')
  @Get('consultations/:id/rtc-signal')
  getRtcSignals(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query('after') after?: string,
  ) {
    return this.consultations.getRtcSignals(id, user, after ? Number(after) : 0);
  }

  @Roles('DOCTOR')
  @Post('consultations/:id/claim')
  claim(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.consultations.claimConsultation(id, user);
  }

  @Roles('PATIENT', 'DOCTOR')
  @Post('consultations/:id/end')
  end(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.consultations.endConsultation(id, user);
  }

  @Roles('DOCTOR')
  @Post('consultations/:id/notes')
  addNote(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(clinicalNoteSchema))
    body: { subjective: string; objective?: string; assessment: string; plan: string },
  ) {
    return this.consultations.addClinicalNote(id, user, body);
  }

  @Roles('DOCTOR')
  @Post('consultations/:id/decline')
  decline(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { reason: string },
  ) {
    return this.consultations.declineAndReferOpd(id, user, body.reason || 'In-person OPD visit advised');
  }

  @Roles('DOCTOR')
  @Post('consultations/:id/prescriptions')
  prescribe(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createPrescriptionSchema))
    body: {
      diagnosis: string;
      advice?: string;
      followUpDate?: string | null;
      items: Array<{
        productId?: string | null;
        medicineName: string;
        dosage: string;
        frequency: string;
        durationDays: number;
        quantity: number;
        instructions?: string;
      }>;
    },
  ) {
    return this.consultations.issuePrescription(id, user, body);
  }

  @Roles('PATIENT', 'DOCTOR', 'PHARMACIST')
  @Get('prescriptions')
  listPrescriptions(@CurrentUser() user: AuthenticatedUser) {
    return this.consultations.listPrescriptions(user);
  }

  @Public()
  @Get('prescriptions/verify/:qrToken')
  verifyQr(@Param('qrToken') qrToken: string) {
    return this.consultations.verifyPrescriptionByQr(qrToken);
  }
}
