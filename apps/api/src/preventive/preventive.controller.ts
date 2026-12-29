import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import {
  AssignPmTechnicianSchema,
  GeneratePmScheduleSchema,
  ReschedulePmSchema,
  SubmitPmChecklistSchema,
  type AssignPmTechnicianInput,
  type BaliZone,
  type GeneratePmScheduleInput,
  type ReschedulePmInput,
  type SubmitPmChecklistInput,
} from "@nata-raksa/shared";
import { Roles } from "../auth/rbac.guard.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { PreventiveService } from "./preventive.service.js";

@Controller("tenants/:tenantId/preventive")
export class PreventiveController {
  constructor(private readonly preventiveService: PreventiveService) {}

  @Post("generate")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC")
  generateSchedule(
    @Param("tenantId") tenantId: string,
    @Body(new ZodValidationPipe(GeneratePmScheduleSchema)) body: GeneratePmScheduleInput
  ) {
    return this.preventiveService.generateMonthlySchedule(tenantId, body.yearMonth);
  }

  @Get("work-orders")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC", "TECHNICIAN", "CLIENT_HQ", "OUTLET_MANAGER")
  listPmWorkOrders(
    @Param("tenantId") tenantId: string,
    @Query("yearMonth") yearMonth?: string,
    @Query("zone") zone?: BaliZone
  ) {
    return this.preventiveService.listPmWorkOrders(tenantId, yearMonth, zone);
  }

  @Patch("work-orders/:pmId/assign")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC")
  assignTechnician(
    @Param("tenantId") tenantId: string,
    @Param("pmId") pmId: string,
    @Body(new ZodValidationPipe(AssignPmTechnicianSchema)) body: AssignPmTechnicianInput
  ) {
    return this.preventiveService.assignTechnician(tenantId, pmId, body, "technical-pic");
  }

  @Patch("work-orders/:pmId/reschedule")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC")
  reschedulePm(
    @Param("tenantId") tenantId: string,
    @Param("pmId") pmId: string,
    @Body(new ZodValidationPipe(ReschedulePmSchema)) body: ReschedulePmInput
  ) {
    return this.preventiveService.reschedulePm(tenantId, pmId, body, "technical-pic");
  }

  @Post("work-orders/:pmId/checklist")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC", "TECHNICIAN")
  submitChecklist(
    @Param("tenantId") tenantId: string,
    @Param("pmId") pmId: string,
    @Body(new ZodValidationPipe(SubmitPmChecklistSchema)) body: SubmitPmChecklistInput
  ) {
    return this.preventiveService.submitChecklist(tenantId, pmId, body, "technician");
  }

  @Get("compliance")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC", "CLIENT_HQ", "OUTLET_MANAGER")
  getZoneCompliance(
    @Param("tenantId") tenantId: string,
    @Query("yearMonth") yearMonth = "2027-01"
  ) {
    return this.preventiveService.getZoneCompliance(tenantId, yearMonth);
  }
}
