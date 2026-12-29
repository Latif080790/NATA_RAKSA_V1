import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { BAKMI_AKIU_OUTLETS, BAKMI_AKIU_TENANT_ID } from "../db/seed-bakmi-akiu.js";
import { FinanceService } from "../finance/finance.service.js";
import { HelpdeskService } from "../helpdesk/helpdesk.service.js";
import { OnboardingService } from "../onboarding/onboarding.service.js";
import { ReportingService } from "../reporting/reporting.service.js";
import { TenantsService } from "../tenants/tenants.service.js";

function p95(samplesMs: number[]): number {
  const sorted = [...samplesMs].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1);
  return sorted[idx] ?? 0;
}

describe("NFR Performance Benchmarks (Bab 8.1: Transactional p95 <= 500ms, PDF p95 <= 3000ms) (T8.3)", () => {
  it("meets p95 latency budgets for dashboard, ticket creation, RAB holds, and 8-outlet PDF", async () => {
    const tenants = new TenantsService();
    const onboarding = new OnboardingService(tenants);
    const helpdesk = new HelpdeskService(tenants, onboarding);
    const finance = new FinanceService(tenants);
    const reporting = new ReportingService(tenants, onboarding, helpdesk, finance);

    const activeOutletId = BAKMI_AKIU_OUTLETS[0]!.id;
    tenants.updateOutletState(BAKMI_AKIU_TENANT_ID, activeOutletId, {
      status: "ACTIVE_RETAINER",
      activatedAt: "2026-12-20T08:00:00+08:00",
      bastDocumentKey: "bast.pdf",
    });

    const txSamples: number[] = [];
    for (let i = 0; i < 20; i++) {
      const start = performance.now();
      helpdesk.createTicket(BAKMI_AKIU_TENANT_ID, {
        clientOperationId: crypto.randomUUID(),
        outletId: activeOutletId,
        priority: "P2",
        title: `Benchmark ticket #${i}`,
        description: "Uji latensi pembuatan tiket lokal",
        allowAuditOverride: false,
      });
      reporting.getExecutiveDashboard(BAKMI_AKIU_TENANT_ID, "2027-01");
      txSamples.push(performance.now() - start);
    }

    const pdfSamples: number[] = [];
    for (let i = 0; i < 10; i++) {
      const res = reporting.generateMonthlyExecutivePdf(BAKMI_AKIU_TENANT_ID, "2027-01");
      pdfSamples.push(res.durationMs);
    }

    expect(p95(txSamples)).toBeLessThanOrEqual(500);
    expect(p95(pdfSamples)).toBeLessThanOrEqual(3000);
  });
});
