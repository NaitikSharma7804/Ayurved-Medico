import { Body, Controller, Delete, Get, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { consentGrantSchema } from '@pamch/schemas';
import type { AuthenticatedUser, ConsentPurpose } from '@pamch/shared-types';
import { CurrentUser } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod.pipe';
import { PrivacyService } from './privacy.service';

@ApiTags('Privacy')
@Controller('privacy')
export class PrivacyController {
  constructor(private readonly privacy: PrivacyService) {}

  @Get('consents')
  listConsents(@CurrentUser() user: AuthenticatedUser) {
    return this.privacy.listConsents(user.id);
  }

  @Post('consents')
  recordConsent(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(consentGrantSchema))
    body: {
      purpose: ConsentPurpose;
      policyVersion: string;
      granted: boolean;
      guardianName?: string;
      guardianRelation?: string;
    },
    @Req() req: Request,
  ) {
    return this.privacy.recordConsent(user.id, body, req.ip);
  }

  @Post('data-export')
  exportData(@CurrentUser() user: AuthenticatedUser) {
    return this.privacy.exportMyData(user.id);
  }

  @Delete('account')
  deleteAccount(@CurrentUser() user: AuthenticatedUser) {
    return this.privacy.deleteAccount(user.id);
  }
}
