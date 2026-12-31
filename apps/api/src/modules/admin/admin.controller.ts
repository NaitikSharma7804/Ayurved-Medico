import { Body, Controller, Get, Header, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { assignRoleSchema } from '@pamch/schemas';
import type { RoleCode } from '@prisma/client';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { CurrentUser, Roles } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod.pipe';
import { AdminService } from './admin.service';

@ApiTags('Admin')
@Controller()
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Roles('COLLEGE_ADMIN', 'SUPER_ADMIN')
  @Get('admin/analytics')
  analytics(
    @Query('days') days?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.admin.getAnalytics(days ? Number(days) : 30, from, to);
  }

  @Roles('COLLEGE_ADMIN', 'SUPER_ADMIN')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="pamch-orders-report.csv"')
  @Get('admin/reports/orders.csv')
  ordersCsv(@Query('days') days: string | undefined, @CurrentUser() user: AuthenticatedUser) {
    return this.admin.exportOrdersCsv(days ? Number(days) : 30, user);
  }

  @Roles('COLLEGE_ADMIN', 'SUPER_ADMIN')
  @Get('admin/users')
  users() {
    return this.admin.listUsers();
  }

  @Roles('SUPER_ADMIN')
  @Post('admin/users/:id/roles')
  assignRole(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(assignRoleSchema)) body: { role: RoleCode },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.assignRole(id, body.role, user);
  }

  @Roles('COLLEGE_ADMIN', 'SUPER_ADMIN')
  @Patch('admin/doctors/:id/verify')
  verifyDoctor(
    @Param('id') id: string,
    @Body() body: { verified: boolean },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.verifyDoctor(id, body.verified, user);
  }

  @Roles('SUPER_ADMIN')
  @Get('admin/settings')
  settings() {
    return this.admin.listSettings();
  }

  @Roles('SUPER_ADMIN')
  @Patch('admin/settings')
  updateSetting(
    @Body() body: { key: string; value: string },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.updateSetting(body.key, body.value, user);
  }

  @Roles('COLLEGE_ADMIN', 'SUPER_ADMIN')
  @Get('admin/admissions/enquiries')
  enquiries() {
    return this.admin.listEnquiries();
  }

  @Roles('SUPER_ADMIN')
  @Get('admin/notification-templates')
  templates() {
    return this.admin.listNotificationTemplates();
  }

  @Roles('SUPER_ADMIN')
  @Get('audit-logs')
  auditLogs(@Query('limit') limit?: string) {
    return this.admin.listAuditLogs(limit ? Number(limit) : 100);
  }
}
