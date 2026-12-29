import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import {
  CreateOutletSchema,
  CreateTenantSchema,
  UpdateContractSchema,
  type CreateOutletInput,
  type CreateTenantInput,
  type UpdateContractInput,
} from "@nata-raksa/shared";
import { Roles } from "../auth/rbac.guard.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { TenantsService } from "./tenants.service.js";

@Controller("tenants")
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Get()
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC")
  listTenants() {
    return this.tenantsService.listTenants();
  }

  @Post()
  @Roles("OWNER_ADMIN")
  createTenant(@Body(new ZodValidationPipe(CreateTenantSchema)) body: CreateTenantInput) {
    return this.tenantsService.createTenant(body);
  }

  @Get(":tenantId")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC", "CLIENT_HQ", "FINANCE")
  getTenant(@Param("tenantId") tenantId: string) {
    return this.tenantsService.getTenant(tenantId);
  }

  @Patch(":tenantId/contract")
  @Roles("OWNER_ADMIN")
  updateContract(
    @Param("tenantId") tenantId: string,
    @Body(new ZodValidationPipe(UpdateContractSchema)) body: UpdateContractInput
  ) {
    return this.tenantsService.updateContract(tenantId, body, "owner-admin");
  }

  @Get(":tenantId/contract/snapshot")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC")
  getContractSnapshot(@Param("tenantId") tenantId: string) {
    return this.tenantsService.getContractSnapshot(tenantId);
  }

  @Get(":tenantId/outlets")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC", "CLIENT_HQ", "OUTLET_MANAGER")
  listOutlets(@Param("tenantId") tenantId: string, @Query("zone") zone?: string) {
    return this.tenantsService.listOutlets(tenantId, zone);
  }

  @Post(":tenantId/outlets")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC")
  createOutlet(
    @Param("tenantId") tenantId: string,
    @Body(new ZodValidationPipe(CreateOutletSchema)) body: CreateOutletInput
  ) {
    return this.tenantsService.createOutlet(tenantId, body);
  }
}
