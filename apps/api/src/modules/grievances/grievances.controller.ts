import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { grievanceSchema } from '@pamch/schemas';
import type { AuthenticatedUser } from '@pamch/shared-types';
import type { CommitteeType, GrievanceStatus } from '@prisma/client';
import { CurrentUser, Public, Roles } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod.pipe';
import { GrievancesService } from './grievances.service';

@ApiTags('Grievances')
@Controller('grievances')
export class GrievancesController {
  constructor(private readonly grievances: GrievancesService) {}

  @Public()
  @Post()
  submit(
    @Body(new ZodValidationPipe(grievanceSchema))
    body: {
      committee: CommitteeType;
      subject: string;
      description: string;
      isAnonymous: boolean;
      contactEmail?: string;
      contactPhone?: string;
    },
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.grievances.submit(body, user?.id);
  }

  @Public()
  @Get('track/:ticketNo')
  track(@Param('ticketNo') ticketNo: string) {
    return this.grievances.track(ticketNo);
  }

  @Get('mine')
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.grievances.listForUser(user.id);
  }

  @Roles('COLLEGE_ADMIN', 'SUPER_ADMIN')
  @Get()
  listAll() {
    return this.grievances.listForAdmin();
  }

  @Roles('COLLEGE_ADMIN', 'SUPER_ADMIN')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() body: { status: GrievanceStatus; resolution?: string },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.grievances.updateStatus(id, body.status, body.resolution, user.id);
  }
}
