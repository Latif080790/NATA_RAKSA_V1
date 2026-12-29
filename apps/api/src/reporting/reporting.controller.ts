import { Controller, Get, Param, Post, Query } from "@nestjs/common";
import { Roles } from "../auth/rbac.guard.js";
import { OutboxWorkerService } from "./outbox-worker.service.js";
import { ReportingService } from "./reporting.service.js";

@Controller("tenants/:tenantId/reporting")
export class ReportingController {
  constructor(
    private readonly reportingService: ReportingService,
    private readonly outboxWorker: OutboxWorkerService
  ) {}

  @Get("dashboard")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC", "CLIENT_HQ", "FINANCE")
  getDashboard(
    @Param("tenantId") tenantId: string,
    @Query("yearMonth") yearMonth = "2027-01"
  ) {
    return this.reportingService.getExecutiveDashboard(tenantId, yearMonth);
  }

  @Get("executive-pdf")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC", "CLIENT_HQ", "FINANCE")
  getExecutivePdf(
    @Param("tenantId") tenantId: string,
    @Query("yearMonth") yearMonth = "2027-01"
  ) {
    const res = this.reportingService.generateMonthlyExecutivePdf(tenantId, yearMonth);
    return {
      fileName: res.fileName,
      sizeBytes: res.pdfBuffer.byteLength,
      durationMs: res.durationMs,
      base64Pdf: res.pdfBuffer.toString("base64"),
    };
  }

  @Get("inbox")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC", "CLIENT_HQ", "FINANCE")
  listPortalInbox(@Param("tenantId") tenantId: string) {
    return this.outboxWorker.listPortalInbox(tenantId);
  }

  @Post("dlq/:eventId/replay")
  @Roles("OWNER_ADMIN")
  replayDlq(@Param("tenantId") tenantId: string, @Param("eventId") eventId: string) {
    return this.outboxWorker.replayDlqEvent(tenantId, eventId);
  }
}
