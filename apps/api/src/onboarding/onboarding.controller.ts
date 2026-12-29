import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import {
  CloseAuditFindingSchema,
  CreateAuditFindingSchema,
  RegisterAssetSchema,
  SignBastSchema,
  type CloseAuditFindingInput,
  type CreateAuditFindingInput,
  type RegisterAssetInput,
  type SignBastInput,
} from "@nata-raksa/shared";
import { Roles } from "../auth/rbac.guard.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { OnboardingService } from "./onboarding.service.js";

@Controller("tenants/:tenantId/onboarding")
export class OnboardingController {
  constructor(private readonly onboardingService: OnboardingService) {}

  @Post("assets")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC")
  registerAsset(
    @Param("tenantId") tenantId: string,
    @Body(new ZodValidationPipe(RegisterAssetSchema)) body: RegisterAssetInput
  ) {
    return this.onboardingService.registerAsset(tenantId, body);
  }

  @Get("assets")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC", "CLIENT_HQ", "OUTLET_MANAGER")
  listAssets(@Param("tenantId") tenantId: string, @Query("outletId") outletId?: string) {
    return this.onboardingService.listAssets(tenantId, outletId);
  }

  @Post("findings")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC")
  createFinding(
    @Param("tenantId") tenantId: string,
    @Body(new ZodValidationPipe(CreateAuditFindingSchema)) body: CreateAuditFindingInput
  ) {
    return this.onboardingService.createAuditFinding(tenantId, body);
  }

  @Post("findings/:findingId/close")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC")
  closeFinding(
    @Param("tenantId") tenantId: string,
    @Param("findingId") findingId: string,
    @Body(new ZodValidationPipe(CloseAuditFindingSchema)) body: CloseAuditFindingInput
  ) {
    return this.onboardingService.closeAuditFinding(tenantId, findingId, body);
  }

  @Get("outlets/:outletId/health-report")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC", "CLIENT_HQ", "OUTLET_MANAGER")
  getHealthReport(@Param("tenantId") tenantId: string, @Param("outletId") outletId: string) {
    return this.onboardingService.getOutletHealthReport(tenantId, outletId);
  }

  @Post("outlets/:outletId/bast")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC", "CLIENT_HQ", "OUTLET_MANAGER")
  signBast(
    @Param("tenantId") tenantId: string,
    @Param("outletId") outletId: string,
    @Body(new ZodValidationPipe(SignBastSchema)) body: SignBastInput
  ) {
    return this.onboardingService.signBast(tenantId, outletId, body, "outlet-signer");
  }

  @Post("outlets/:outletId/activate")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC")
  activateOutlet(@Param("tenantId") tenantId: string, @Param("outletId") outletId: string) {
    return this.onboardingService.activateOutlet(tenantId, outletId, "technical-pic");
  }
}
