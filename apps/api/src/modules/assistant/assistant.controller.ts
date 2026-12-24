import { Body, Controller, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { CurrentUser, Public, SkipCsrf } from '../../common/decorators';
import { AssistantService, type AssistantMessage } from './assistant.service';

@ApiTags('Assistant')
@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  @Public()
  @SkipCsrf()
  @Post('chat')
  chat(
    @Body() body: { message: string; history?: AssistantMessage[] },
    @CurrentUser() user: AuthenticatedUser | undefined,
    @Req() req: Request,
  ) {
    return this.assistant.chat(body?.message || '', body?.history || [], user, req.ip);
  }
}
