import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { ForbiddenException, UnprocessableEntityException } from "@nestjs/common";
import { calculateProRataRetainerIdr, calculateRabBreakdown } from "@nata-raksa/shared";
import { BAKMI_AKIU_OUTLETS, BAKMI_AKIU_TENANT_ID } from "../db/seed-bakmi-akiu.js";
import { TenantsService } from "../tenants/tenants.service.js";
import { FinanceService } from "./finance.service.js";

describe("Finance, Prepaid Wallet Locking, Magic Link Concurrency & Retainer Pro-Rata (T5.1-T5.9)", () => {
  const picId = "30000000-0000-4000-8000-000000000002";
  const financeId = "30000000-0000-4000-8000-000000000004";

  it("enforces exact Cost+20% breakdown and uniform <=1,500,000 vs >1,500,000 threshold", () => {
    // 1,250,000 + 20% = 1,500,000 -> auto-approved (requiresApproval = false)
    const exactBoundary = calculateRabBreakdown(1_250_000, 20, 0, 1_500_000);
    expect(exactBoundary.feeIdr).toBe(250_000);
    expect(exactBoundary.totalFinalIdr).toBe(1_500_000);
    expect(exactBoundary.requiresApproval).toBe(false);

    // 1,250,001 + 20% = 1,500,001 -> requires written approval
    const aboveBoundary = calculateRabBreakdown(1_250_001, 20, 0, 1_500_000);
    expect(aboveBoundary.totalFinalIdr).toBe(1_500_001);
    expect(aboveBoundary.requiresApproval).toBe(true);
  });

  it("prevents double-approval on concurrent Magic Link POST and keeps GET preview strictly read-only", async () => {
    const tenants = new TenantsService();
    const svc = new FinanceService(tenants);

    const created = await svc.createRabQuote(
      BAKMI_AKIU_TENANT_ID,
      {
        workOrderId: crypto.randomUUID(),
        priority: "P2",
        subtotalCostIdr: 2_000_000, // +20% = 2,400,000 (> 1.5M)
        feePct: 20,
        taxPct: 0,
        approvalThresholdIdr: 1_500_000,
        description: "Penggantian kompresor AC 2PK",
      },
      picId
    );

    expect(created.rab.status).toBe("AWAITING_APPROVAL");
    expect(created.magicLinkRawToken).not.toBeNull();
    expect(svc.getWallet(BAKMI_AKIU_TENANT_ID).activeHoldsIdr).toBe(2_400_000);
    expect(svc.getWallet(BAKMI_AKIU_TENANT_ID).availableBalanceIdr).toBe(17_600_000);

    // GET preview never mutates token or RAB
    const preview = svc.previewMagicLink(created.magicLinkRawToken!);
    expect(preview.status).toBe("VALID");
    expect(preview.rabQuote?.status).toBe("AWAITING_APPROVAL");

    // Concurrent double-POST race -> exactly 1 succeeds, 1 fails with ConflictException
    const results = await Promise.allSettled([
      svc.confirmMagicLinkApproval(created.magicLinkRawToken!, {
        approverName: "HQ Bakmi Akiu",
        approverRole: "CLIENT_HQ",
      }),
      svc.confirmMagicLinkApproval(created.magicLinkRawToken!, {
        approverName: "HQ Bakmi Akiu",
        approverRole: "CLIENT_HQ",
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(svc.previewMagicLink(created.magicLinkRawToken!).status).toBe("ALREADY_CONSUMED");
  });

  it("serializes concurrent RAB holds on thin balance so available balance never goes negative, and flags P1 as UNFUNDED_EMERGENCY", async () => {
    const tenants = new TenantsService();
    const svc = new FinanceService(tenants);

    // Two concurrent RABs of 12,000,000 each against 20,000,000 deposit -> only 1 can hold
    const [r1, r2] = await Promise.allSettled([
      svc.createRabQuote(
        BAKMI_AKIU_TENANT_ID,
        {
          workOrderId: crypto.randomUUID(),
          priority: "P2",
          subtotalCostIdr: 10_000_000, // 12,000,000 final
          feePct: 20,
          taxPct: 0,
          approvalThresholdIdr: 1_500_000,
          description: "Perbaikan instalasi ducting 1",
        },
        picId
      ),
      svc.createRabQuote(
        BAKMI_AKIU_TENANT_ID,
        {
          workOrderId: crypto.randomUUID(),
          priority: "P2",
          subtotalCostIdr: 10_000_000, // 12,000,000 final
          feePct: 20,
          taxPct: 0,
          approvalThresholdIdr: 1_500_000,
          description: "Perbaikan instalasi ducting 2",
        },
        picId
      ),
    ]);

    expect([r1, r2].filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect([r1, r2].filter((r) => r.status === "rejected")).toHaveLength(1);
    expect(svc.getWallet(BAKMI_AKIU_TENANT_ID).availableBalanceIdr).toBe(8_000_000);

    // P1 emergency exceeding remaining 8,000,000 -> UNFUNDED_EMERGENCY without negative balance
    const p1Unfunded = await svc.createRabQuote(
      BAKMI_AKIU_TENANT_ID,
      {
        workOrderId: crypto.randomUUID(),
        priority: "P1",
        subtotalCostIdr: 9_000_000, // 10,800,000 final
        feePct: 20,
        taxPct: 0,
        approvalThresholdIdr: 1_500_000,
        description: "Panel utama terbakar darurat",
      },
      picId
    );
    expect(p1Unfunded.rab.status).toBe("UNFUNDED_EMERGENCY");
    expect(p1Unfunded.hold).toBeNull();
    expect(svc.getWallet(BAKMI_AKIU_TENANT_ID).availableBalanceIdr).toBe(8_000_000);
  });

  it("enforces Separation of Duties, idempotencyKey debit, append-only reversal, 20% Low Balance alert & Anti Split-Ticket", async () => {
    const tenants = new TenantsService();
    const svc = new FinanceService(tenants);
    const sharedAssetId = crypto.randomUUID();

    // 1st RAB on asset (16,800,000 -> drops balance below 20% alert threshold 4,000,000 after debit)
    const first = await svc.createRabQuote(
      BAKMI_AKIU_TENANT_ID,
      {
        workOrderId: crypto.randomUUID(),
        assetId: sharedAssetId,
        priority: "P2",
        subtotalCostIdr: 14_000_000, // 16,800,000 final
        feePct: 20,
        taxPct: 0,
        approvalThresholdIdr: 1_500_000,
        description: "Overhaul besar exhaust utama",
      },
      picId
    );
    await svc.confirmMagicLinkApproval(first.magicLinkRawToken!, {
      approverName: "HQ",
      approverRole: "CLIENT_HQ",
    });

    // 2nd RAB on same asset within 7 days -> triggers Anti Split-Ticket alert
    const second = await svc.createRabQuote(
      BAKMI_AKIU_TENANT_ID,
      {
        workOrderId: crypto.randomUUID(),
        parentWorkOrderId: first.rab.workOrderId,
        assetId: sharedAssetId,
        priority: "P2",
        subtotalCostIdr: 1_000_000, // 1,200,000 final
        feePct: 20,
        taxPct: 0,
        approvalThresholdIdr: 1_500_000,
        description: "Tambahan pipa ducting susulan",
      },
      picId
    );
    expect(second.splitTicketAlert?.countIn7Days).toBe(2);

    // Separation of duties: creator (picId) cannot verify own receipt
    await expect(
      svc.verifyReceiptAndDebit(
        BAKMI_AKIU_TENANT_ID,
        {
          rabQuoteId: first.rab.id,
          idempotencyKey: "debit-key-0001",
          receiptObjectKey: `${BAKMI_AKIU_TENANT_ID}/receipts/nota-1.jpg`,
        },
        picId
      )
    ).rejects.toThrow(ForbiddenException);

    // Finance verifies -> debits 16,800,000, posted balance becomes 3,200,000 (<= 4,000,000 alert!)
    const debited = await svc.verifyReceiptAndDebit(
      BAKMI_AKIU_TENANT_ID,
      {
        rabQuoteId: first.rab.id,
        idempotencyKey: "debit-key-0001",
        receiptObjectKey: `${BAKMI_AKIU_TENANT_ID}/receipts/nota-1.jpg`,
      },
      financeId
    );
    expect(debited.wallet.postedBalanceIdr).toBe(3_200_000);
    expect(
      svc.listOutboxEvents(BAKMI_AKIU_TENANT_ID).some((e) => e.eventType === "LOW_DEPOSIT_ALERT")
    ).toBe(true);

    // Replay same idempotencyKey -> no double-debit
    const replay = await svc.verifyReceiptAndDebit(
      BAKMI_AKIU_TENANT_ID,
      {
        rabQuoteId: first.rab.id,
        idempotencyKey: "debit-key-0001",
        receiptObjectKey: `${BAKMI_AKIU_TENANT_ID}/receipts/nota-1.jpg`,
      },
      financeId
    );
    expect(replay.idempotentReplay).toBe(true);
    expect(svc.getWallet(BAKMI_AKIU_TENANT_ID).postedBalanceIdr).toBe(3_200_000);

    // Append-only reversal restores balance without mutating original debit row
    const reversed = await svc.reverseLedgerEntry(
      BAKMI_AKIU_TENANT_ID,
      {
        originalEntryId: debited.entry.id,
        idempotencyKey: "reversal-key-0001",
        reason: "Koreksi nominal nota revisi supplier",
      },
      financeId
    );
    expect(reversed.entry.reversalOfId).toBe(debited.entry.id);
    expect(reversed.entry.direction).toBe("CREDIT");
    expect(reversed.wallet.postedBalanceIdr).toBe(20_000_000);
    expect(svc.listLedgerEntries(BAKMI_AKIU_TENANT_ID)).toHaveLength(2);
  });

  it("calculates exact pro-rata monthly retainer per outlet activation date", () => {
    // Activated Jan 16 in 31-day month -> 16 active days inclusive (16..31)
    const proRata = calculateProRataRetainerIdr(2_500_000, "2027-01-16T02:00:00Z", "2027-01");
    expect(proRata).toBe(Math.round((2_500_000 * 16) / 31));

    // Full month when activated earlier
    expect(calculateProRataRetainerIdr(2_500_000, "2026-12-20T02:00:00Z", "2027-01")).toBe(2_500_000);

    // Zero when not yet activated
    expect(calculateProRataRetainerIdr(2_500_000, "2027-02-01T02:00:00Z", "2027-01")).toBe(0);

    const tenants = new TenantsService();
    const svc = new FinanceService(tenants);
    tenants.updateOutletState(BAKMI_AKIU_TENANT_ID, BAKMI_AKIU_OUTLETS[0]!.id, {
      status: "ACTIVE_RETAINER",
      activatedAt: "2026-12-20T08:00:00+08:00",
      bastDocumentKey: "bast.pdf",
    });
    const billing = svc.calculateMonthlyRetainerBilling(BAKMI_AKIU_TENANT_ID, "2027-01");
    expect(billing.totalBillIdr).toBe(2_500_000);
  });
});
