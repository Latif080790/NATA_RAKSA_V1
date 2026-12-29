import { Body, Controller, Get, Param, Patch, Post } from "@nestjs/common";
import {
  CreateHelpdeskTicketSchema,
  RequestClockStopSchema,
  ReviewClockStopSchema,
  TriageTicketSchema,
  ValidateWarrantySchema,
  type CreateHelpdeskTicketInput,
  type RequestClockStopInput,
  type ReviewClockStopInput,
  type TriageTicketInput,
  type ValidateWarrantyInput,
} from "@nata-raksa/shared";
import { Roles } from "../auth/rbac.guard.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { HelpdeskService } from "./helpdesk.service.js";

@Controller("tenants/:tenantId/helpdesk")
export class HelpdeskController {
  constructor(private readonly helpdeskService: HelpdeskService) {}

  @Post("tickets")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC", "OUTLET_MANAGER", "CLIENT_HQ")
  createTicket(
    @Param("tenantId") tenantId: string,
    @Body(new ZodValidationPipe(CreateHelpdeskTicketSchema)) body: CreateHelpdeskTicketInput
  ) {
    return this.helpdeskService.createTicket(tenantId, body);
  }

  @Get("tickets")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC", "CLIENT_HQ", "OUTLET_MANAGER")
  listTickets(@Param("tenantId") tenantId: string) {
    return this.helpdeskService.listTickets(tenantId);
  }

  @Patch("tickets/:ticketId/triage")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC")
  triageTicket(
    @Param("tenantId") tenantId: string,
    @Param("ticketId") ticketId: string,
    @Body(new ZodValidationPipe(TriageTicketSchema)) body: TriageTicketInput
  ) {
    return this.helpdeskService.triageTicket(tenantId, ticketId, body);
  }

  @Post("tickets/:ticketId/clock-stops")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC", "TECHNICIAN")
  requestClockStop(
    @Param("tenantId") tenantId: string,
    @Param("ticketId") ticketId: string,
    @Body(new ZodValidationPipe(RequestClockStopSchema)) body: RequestClockStopInput
  ) {
    return this.helpdeskService.requestClockStop(tenantId, ticketId, body, "technician");
  }

  @Patch("clock-stops/:clockStopId/review")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC")
  reviewClockStop(
    @Param("tenantId") tenantId: string,
    @Param("clockStopId") clockStopId: string,
    @Body(new ZodValidationPipe(ReviewClockStopSchema)) body: ReviewClockStopInput
  ) {
    return this.helpdeskService.reviewClockStop(tenantId, clockStopId, body, "technical-pic");
  }

  @Patch("tickets/:ticketId/warranty")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC")
  validateWarranty(
    @Param("tenantId") tenantId: string,
    @Param("ticketId") ticketId: string,
    @Body(new ZodValidationPipe(ValidateWarrantySchema)) body: ValidateWarrantyInput
  ) {
    return this.helpdeskService.validateWarrantyClaim(tenantId, ticketId, body);
  }
}
