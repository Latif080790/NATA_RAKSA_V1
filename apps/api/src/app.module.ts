import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AuthController } from "./auth/auth.controller.js";
import { AuthService } from "./auth/auth.service.js";
import { RbacGuard } from "./auth/rbac.guard.js";
import { HealthController } from "./health/health.controller.js";
import { OnboardingController } from "./onboarding/onboarding.controller.js";
import { OnboardingService } from "./onboarding/onboarding.service.js";
import { StorageService } from "./storage/storage.service.js";
import { TenantsController } from "./tenants/tenants.controller.js";
import { TenantsService } from "./tenants/tenants.service.js";

@Module({
  controllers: [HealthController, AuthController, TenantsController, OnboardingController],
  providers: [
    AuthService,
    StorageService,
    TenantsService,
    OnboardingService,
    {
      provide: APP_GUARD,
      useClass: RbacGuard,
    },
  ],
})
export class AppModule {}
