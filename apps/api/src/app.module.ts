import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AuthController } from "./auth/auth.controller.js";
import { AuthService } from "./auth/auth.service.js";
import { RbacGuard } from "./auth/rbac.guard.js";
import { FieldController } from "./field/field.controller.js";
import { FieldService } from "./field/field.service.js";
import { FinanceController } from "./finance/finance.controller.js";
import { FinanceService } from "./finance/finance.service.js";
import { HealthController } from "./health/health.controller.js";
import { HelpdeskController } from "./helpdesk/helpdesk.controller.js";
import { HelpdeskService } from "./helpdesk/helpdesk.service.js";
import { OnboardingController } from "./onboarding/onboarding.controller.js";
import { OnboardingService } from "./onboarding/onboarding.service.js";
import { PreventiveController } from "./preventive/preventive.controller.js";
import { PreventiveService } from "./preventive/preventive.service.js";
import { StorageService } from "./storage/storage.service.js";
import { TenantsController } from "./tenants/tenants.controller.js";
import { TenantsService } from "./tenants/tenants.service.js";

@Module({
  controllers: [
    HealthController,
    AuthController,
    TenantsController,
    OnboardingController,
    PreventiveController,
    HelpdeskController,
    FinanceController,
    FieldController,
  ],
  providers: [
    AuthService,
    StorageService,
    TenantsService,
    OnboardingService,
    PreventiveService,
    HelpdeskService,
    FinanceService,
    FieldService,
    {
      provide: APP_GUARD,
      useClass: RbacGuard,
    },
  ],
})
export class AppModule {}
