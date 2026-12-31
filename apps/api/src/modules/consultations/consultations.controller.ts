import { Body, Controller, Get, Param, Post } from '@nestjs/common';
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

  @Public()
  @Post('call-test')
  testCall(@Body() body: unknown) {
    return this.consultations.testCall(body);
  }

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
    @Body() body: unknown,
  ) {
    return this.consultations.postRtcSignal(id, user, body);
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

  @Roles('PATIENT')
  @Post('consultations/:id/cancel')
  cancel(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.consultations.cancelWaitingConsultation(id, user);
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

  @Roles('PATIENT')
  @Get('prescriptions/:id/order-preview')
  orderPreview(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.consultations.getPrescriptionOrderPreview(id, user);
  }

  @Public()
  @Get('prescriptions/verify/:qrToken')
  verifyQr(@Param('qrToken') qrToken: string) {
    return this.consultations.verifyPrescriptionByQr(qrToken);
  }
}
