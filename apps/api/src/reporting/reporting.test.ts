import { describe, expect, it } from "vitest";
import { BAKMI_AKIU_TENANT_ID } from "../db/seed-bakmi-akiu.js";
import { FinanceService } from "../finance/finance.service.js";
import { HelpdeskService } from "../helpdesk/helpdesk.service.js";
import { OnboardingService } from "../onboarding/onboarding.service.js";
import { TenantsService } from "../tenants/tenants.service.js";
import { OutboxWorkerService, type NotificationTransport } from "./outbox-worker.service.js";
import { ReportingService } from "./reporting.service.js";

describe("Reporting, Outbox Fallback (WA->Email->Portal), DLQ Replay & PDF <= 3s (T7.1-T7.7)", () => {
  it("falls back automatically from WhatsApp outage to Email + Portal Inbox without duplicates", async () => {
    const worker = new OutboxWorkerService();
    const first = worker.enqueueNotification({
      tenantId: BAKMI_AKIU_TENANT_ID,
      eventType: "RAB_MAGIC_LINK_REQUIRED",
      recipientPhone: "+628110000005",
      recipientEmail: "hq@bakmiakiu.id",
      title: "Persetujuan RAB > Rp1,5 jt",
      body: "Silakan tinjau rincian RAB AC Renon via Magic Link.",
      idempotencyKey: "rab-ml-001",
    });
    expect(first.deduplicated).toBe(false);

    // Duplicate enqueue with same idempotencyKey -> deduplicated
    const dup = worker.enqueueNotification({
      tenantId: BAKMI_AKIU_TENANT_ID,
      eventType: "RAB_MAGIC_LINK_REQUIRED",
      recipientPhone: "+628110000005",
      recipientEmail: "hq@bakmiakiu.id",
      title: "Persetujuan RAB > Rp1,5 jt",
      body: "Duplicate",
      idempotencyKey: "rab-ml-001",
    });
    expect(dup.deduplicated).toBe(true);

    let emailCalls = 0;
    const waDownTransport: NotificationTransport = {
      async sendWhatsApp() {
        throw new Error("WhatsApp Cloud API 503");
      },
      async sendEmail() {
        emailCalls += 1;
      },
    };

    const result = await worker.processDueEvents(waDownTransport);
    expect(result.processed).toBe(1);
    expect(emailCalls).toBe(1);

    const events = worker.listEvents(BAKMI_AKIU_TENANT_ID);
    expect(events[0]?.status).toBe("PROCESSED");
    expect(events[0]?.deliveredChannels).toEqual(["EMAIL", "PORTAL_INBOX"]);

    const inbox = worker.listPortalInbox(BAKMI_AKIU_TENANT_ID);
    expect(inbox).toHaveLength(1);
    expect(inbox[0]?.fallbackUsed).toBe(true);
  });

  it("moves permanently failing events to DLQ and supports admin replay", async () => {
    const worker = new OutboxWorkerService();
    const { event } = worker.enqueueNotification({
      tenantId: BAKMI_AKIU_TENANT_ID,
      eventType: "DEPOSIT_LOW_20_PCT",
      recipientPhone: "+628110000005",
      recipientEmail: "hq@bakmiakiu.id",
      title: "Alert Saldo Deposit <= 20%",
      body: "Segera lakukan top-up deposit.",
      idempotencyKey: "low-dep-001",
      maxAttempts: 2,
    });

    const allDown: NotificationTransport = {
      async sendWhatsApp() {
        throw new Error("WA down");
      },
      async sendEmail() {
        throw new Error("SMTP down");
      },
    };

    const t0 = new Date("2027-01-10T01:00:00Z");
    const r1 = await worker.processDueEvents(allDown, t0);
    expect(r1.retried).toBe(1);

    // Advance clock past backoff -> second failure moves to DLQ
    const t1 = new Date("2027-01-10T01:05:00Z");
    const r2 = await worker.processDueEvents(allDown, t1);
    expect(r2.dlq).toBe(1);
    expect(worker.listEvents(BAKMI_AKIU_TENANT_ID)[0]?.status).toBe("DLQ");

    // Admin replays DLQ event once gateway recovers
    worker.replayDlqEvent(BAKMI_AKIU_TENANT_ID, event.id, t1);
    const recovered = await worker.processDueEvents(undefined, t1);
    expect(recovered.processed).toBe(1);
  });

  it("generates a valid 8-outlet Monthly Executive PDF in <= 3000 ms", () => {
    const tenants = new TenantsService();
    const onboarding = new OnboardingService(tenants);
    const helpdesk = new HelpdeskService(tenants, onboarding);
    const finance = new FinanceService(tenants);
    const reporting = new ReportingService(tenants, onboarding, helpdesk, finance);

    const res = reporting.generateMonthlyExecutivePdf(BAKMI_AKIU_TENANT_ID, "2027-01");
    expect(res.durationMs).toBeLessThanOrEqual(3000);
    expect(res.pdfBuffer.subarray(0, 8).toString("utf8")).toBe("%PDF-1.4");
    expect(res.pdfBuffer.toString("utf8")).toContain("%%EOF");
    expect(res.pdfBuffer.toString("utf8")).toContain("Bakmi Akiu");
  });
});
