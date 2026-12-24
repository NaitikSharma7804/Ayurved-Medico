import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { admissionEnquirySchema, cmsPageSchema } from '@pamch/schemas';
import type { AuthenticatedUser } from '@pamch/shared-types';
import type { ContentStatus } from '@prisma/client';
import { CurrentUser, Public, Roles } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod.pipe';
import { CmsService } from './cms.service';

@ApiTags('Public')
@Controller()
export class CmsController {
  constructor(private readonly cms: CmsService) {}

  @Public()
  @Get('public/pages/:slug')
  getPage(@Param('slug') slug: string) {
    return this.cms.getPublishedPage(slug);
  }

  @Public()
  @Get('public/departments')
  listDepartments() {
    return this.cms.listDepartments();
  }

  @Public()
  @Get('public/faculty')
  listFaculty() {
    return this.cms.listFaculty();
  }

  @Public()
  @Get('public/notices')
  listNotices(@Query('category') category?: string) {
    return this.cms.listNotices(category);
  }

  @Public()
  @Get('public/search')
  search(@Query('q') q = '') {
    return this.cms.search(q);
  }

  @Public()
  @Post('public/admissions/enquiries')
  enquiry(
    @Body(new ZodValidationPipe(admissionEnquirySchema))
    body: {
      fullName: string;
      phone: string;
      email?: string;
      neetScore?: number;
      state?: string;
      message?: string;
    },
  ) {
    return this.cms.createEnquiry(body);
  }

  @Public()
  @Get('ncism/disclosures')
  ncismPublic() {
    return this.cms.listNcismDisclosures(false);
  }

  @Roles('CONTENT_EDITOR', 'COLLEGE_ADMIN', 'SUPER_ADMIN')
  @Get('admin/ncism/disclosures')
  ncismAdmin() {
    return this.cms.listNcismDisclosures(true);
  }

  @Roles('CONTENT_EDITOR', 'COLLEGE_ADMIN', 'SUPER_ADMIN')
  @Get('admin/pages')
  listAllPages() {
    return this.cms.listAllPages();
  }

  @Roles('CONTENT_EDITOR', 'COLLEGE_ADMIN', 'SUPER_ADMIN')
  @Post('admin/pages')
  savePage(
    @Body(new ZodValidationPipe(cmsPageSchema))
    body: {
      slug: string;
      titleEn: string;
      titleHi?: string;
      summaryEn?: string;
      summaryHi?: string;
      bodyEn: string;
      bodyHi?: string;
    },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.cms.createOrUpdatePage(body, user.id);
  }

  @Roles('CONTENT_EDITOR', 'COLLEGE_ADMIN', 'SUPER_ADMIN')
  @Patch('admin/pages/:id/status')
  transitionStatus(
    @Param('id') id: string,
    @Body() body: { status: ContentStatus },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.cms.transitionPageStatus(id, body.status, user.id);
  }
}
