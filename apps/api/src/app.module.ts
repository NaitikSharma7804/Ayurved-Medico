import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CommonModule } from './common/common.module';
import { AuthGuard, CsrfGuard, RolesGuard } from './common/guards';
import { HealthController } from './modules/health/health.controller';
import { AuthController } from './modules/auth/auth.controller';
import { AuthService } from './modules/auth/auth.service';
import { PrivacyController } from './modules/privacy/privacy.controller';
import { PrivacyService } from './modules/privacy/privacy.service';
import { CmsController } from './modules/cms/cms.controller';
import { CmsService } from './modules/cms/cms.service';
import { GrievancesController } from './modules/grievances/grievances.controller';
import { GrievancesService } from './modules/grievances/grievances.service';
import { AppointmentsController } from './modules/appointments/appointments.controller';
import { AppointmentsService } from './modules/appointments/appointments.service';
import { ConsultationsController } from './modules/consultations/consultations.controller';
import { ConsultationsService } from './modules/consultations/consultations.service';
import { PharmacyController } from './modules/pharmacy/pharmacy.controller';
import { PharmacyService } from './modules/pharmacy/pharmacy.service';
import { OrdersController } from './modules/orders/orders.controller';
import { OrdersService } from './modules/orders/orders.service';
import { PortalController } from './modules/portal/portal.controller';
import { PortalService } from './modules/portal/portal.service';
import { AdminController } from './modules/admin/admin.controller';
import { AdminService } from './modules/admin/admin.service';
import { AssistantController } from './modules/assistant/assistant.controller';
import { AssistantService } from './modules/assistant/assistant.service';
import { NotificationsController } from './modules/notifications/notifications.controller';
import { NotificationsService } from './modules/notifications/notifications.service';

@Module({
  imports: [CommonModule],
  controllers: [
    HealthController,
    AuthController,
    PrivacyController,
    CmsController,
    GrievancesController,
    AppointmentsController,
    ConsultationsController,
    PharmacyController,
    OrdersController,
    PortalController,
    AdminController,
    AssistantController,
    NotificationsController,
  ],
  providers: [
    AuthService,
    PrivacyService,
    CmsService,
    GrievancesService,
    AppointmentsService,
    ConsultationsService,
    PharmacyService,
    OrdersService,
    PortalService,
    AdminService,
    AssistantService,
    NotificationsService,
    // Global deny-by-default security guard stack
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
