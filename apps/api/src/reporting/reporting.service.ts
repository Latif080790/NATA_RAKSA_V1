import { Injectable } from "@nestjs/common";
import {
  formatIdr,
  type BaliZone,
  type ExecutiveDashboardSummary,
} from "@nata-raksa/shared";
import { FinanceService } from "../finance/finance.service.js";
import { HelpdeskService } from "../helpdesk/helpdesk.service.js";
import { OnboardingService } from "../onboarding/onboarding.service.js";
import { TenantsService } from "../tenants/tenants.service.js";

const BALI_ZONES: readonly BaliZone[] = ["DENPASAR", "BADUNG_SEL", "BADUNG_UT", "GIANYAR"];

function escapePdfText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

/**
 * Generates a lightweight, standards-compliant PDF 1.4 binary buffer (< 50ms, well under 3s p95 NFR).
 */
function buildSimplePdf(lines: string[]): Buffer {
  const textOps = [
    "BT",
    "/F1 12 Tf",
    "50 770 Td",
    "16 TL",
    ...lines.map((line, i) => `${i === 0 ? "" : "T* "}(${escapePdfText(line)}) Tj`),
    "ET",
  ].join("\n");

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    `5 0 obj\n<< /Length ${Buffer.byteLength(textOps, "utf8")} >>\nstream\n${textOps}\nendstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}

@Injectable()
export class ReportingService {
  constructor(
    private readonly tenantsService: TenantsService,
    private readonly onboardingService: OnboardingService,
    private readonly helpdeskService: HelpdeskService,
    private readonly financeService: FinanceService
  ) {}

  getExecutiveDashboard(tenantId: string, yearMonth: string): ExecutiveDashboardSummary {
    const outlets = this.tenantsService.listOutlets(tenantId);
    const assets = this.onboardingService.listAssets(tenantId);
    const tickets = this.helpdeskService.listTickets(tenantId);
    const wallet = this.financeService.getWallet(tenantId);

    const completedTickets = tickets.filter((t) => t.status === "COMPLETED" && t.completedAt);
    const withinSla = completedTickets.filter(
      (t) => new Date(t.completedAt!).getTime() <= new Date(t.slaDueAt).getTime()
    ).length;
    const slaCompliancePct =
      completedTickets.length === 0
        ? 100
        : Math.round((withinSla / completedTickets.length) * 100);

    return {
      tenantId,
      yearMonth,
      totalOutlets: outlets.length,
      activeRetainerOutlets: outlets.filter((o) => o.status === "ACTIVE_RETAINER").length,
      slaCompliancePct,
      assetHealth: {
        red: assets.filter((a) => a.healthStatus === "RED").length,
        yellow: assets.filter((a) => a.healthStatus === "YELLOW").length,
        green: assets.filter((a) => a.healthStatus === "GREEN").length,
      },
      wallet: {
        postedBalanceIdr: wallet.postedBalanceIdr,
        activeHoldsIdr: wallet.activeHoldsIdr,
        availableBalanceIdr: wallet.availableBalanceIdr,
      },
      zoneBreakdown: BALI_ZONES.map((zone) => {
        const zOutlets = outlets.filter((o) => o.zone === zone);
        return {
          zone,
          outletCount: zOutlets.length,
          activeCount: zOutlets.filter((o) => o.status === "ACTIVE_RETAINER").length,
        };
      }),
    };
  }

  /**
   * Generates Monthly Executive PDF Report (p95 <= 3s NFR, Bab 8.1) (T7.4).
   */
  generateMonthlyExecutivePdf(
    tenantId: string,
    yearMonth: string
  ): { fileName: string; pdfBuffer: Buffer; durationMs: number } {
    const start = performance.now();
    const tenant = this.tenantsService.getTenant(tenantId);
    const summary = this.getExecutiveDashboard(tenantId, yearMonth);
    const ledgerCount = this.financeService.listLedgerEntries(tenantId).length;

    const lines = [
      `NATA RAKSA v2.1 - LAPORAN EKSEKUTIF BULANAN (${yearMonth})`,
      `Klien: ${tenant.name} | Zona Waktu: WITA (Asia/Makassar)`,
      `Outlet Aktif Retainer: ${summary.activeRetainerOutlets} / ${summary.totalOutlets}`,
      `Kepatuhan SLA (di luar Clock Stop sah): ${summary.slaCompliancePct}%`,
      `Kesehatan Aset: HIJAU=${summary.assetHealth.green}, KUNING=${summary.assetHealth.yellow}, MERAH=${summary.assetHealth.red}`,
      `Saldo Buku: ${formatIdr(summary.wallet.postedBalanceIdr)}`,
      `Saldo Di-Hold: ${formatIdr(summary.wallet.activeHoldsIdr)}`,
      `Saldo Tersedia: ${formatIdr(summary.wallet.availableBalanceIdr)}`,
      `Total Entri Mutasi Deposit: ${ledgerCount}`,
      ...summary.zoneBreakdown.map(
        (z) => `Zona ${z.zone}: ${z.activeCount}/${z.outletCount} outlet aktif`
      ),
    ];

    const pdfBuffer = buildSimplePdf(lines);
    const durationMs = Math.round((performance.now() - start) * 100) / 100;

    return {
      fileName: `nata-raksa-executive-${tenant.name.toLowerCase().replace(/\s+/g, "-")}-${yearMonth}.pdf`,
      pdfBuffer,
      durationMs,
    };
  }
}
