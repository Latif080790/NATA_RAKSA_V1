import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AuthController } from "./auth/auth.controller.js";
import { AuthService } from "./auth/auth.service.js";
import { RbacGuard } from "./auth/rbac.guard.js";
import { HealthController } from "./health/health.controller.js";

@Module({
  controllers: [HealthController, AuthController],
  providers: [
    AuthService,
    {
      provide: APP_GUARD,
      useClass: RbacGuard,
    },
  ],
})
export class AppModule {}
