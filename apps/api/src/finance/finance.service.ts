import crypto from "node:crypto";
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import {
  calculateProRataRetainerIdr,
  calculateRabBreakdown,
  MAGIC_LINK_TTL_HOURS,
  type ConfirmMagicLinkInput,
  type CreateRabQuoteInput,
  type DepositLedgerEntryRecord,
  type MagicLinkPreview,
  type RabQuoteRecord,
  type ReverseLedgerInput,
  type TopUpWalletInput,
  type VerifyReceiptDebitInput,
  type WalletAccountRecord,
  type WalletHoldRecord,
} from "@nata-raksa/shared";
import { BAKMI_AKIU_CONTRACT_BASELINE, BAKMI_AKIU_TENANT_ID } from "../db/seed-bakmi-akiu.js";
import { TenantsService } from "../tenants/tenants.service.js";

interface StoredApprovalToken {
  id: string;
  tenantId: string;
  rabQuoteId: string;
  tokenHash: string;
  expiresAt: string;
  consumedAt: string | null;
  approvedByMeta: Record<string, string> | null;
  createdAt: string;
}

export interface SplitTicketAlert {
  id: string;
  tenantId: string;
  assetId: string;
  rabQuoteId: string;
  countIn7Days: number;
  createdAt: string;
}

export interface FinanceOutboxEvent {
  id: string;
  tenantId: string;
  eventType: "MAGIC_LINK_ISSUED" | "LOW_DEPOSIT_ALERT" | "UNFUNDED_EMERGENCY_ESCALATION";
  payload: Record<string, string | number | boolean | null>;
  idempotencyKey: string;
  createdAt: string;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

function sha256Hex(raw: string): string {
  return crypto.createHash("sha256").update(raw, "utf8").digest("hex");
}

@Injectable()
export class FinanceService {
  private readonly wallets = new Map<string, WalletAccountRecord>();
  private readonly holds = new Map<string, WalletHoldRecord>();
  private readonly rabQuotes = new Map<string, RabQuoteRecord>();
  private readonly approvalTokens = new Map<string, StoredApprovalToken>();
  private readonly ledgerEntries = new Map<string, DepositLedgerEntryRecord>();
  private readonly ledgerIdempotency = new Map<string, string>();
  private readonly splitTicketAlerts: SplitTicketAlert[] = [];
  private readonly outboxEvents: FinanceOutboxEvent[] = [];
  private readonly walletLocks = new Map<string, Promise<void>>();

  constructor(private readonly tenantsService: TenantsService) {
    this.seedBaselineWallet();
  }

  private seedBaselineWallet(): void {
    const initial = BAKMI_AKIU_CONTRACT_BASELINE.depositInitialIdr;
    const alert = Math.round((initial * BAKMI_AKIU_CONTRACT_BASELINE.depositAlertPct) / 100);
    this.wallets.set(BAKMI_AKIU_TENANT_ID, {
      id: "40000000-0000-4000-8000-000000000001",
      tenantId: BAKMI_AKIU_TENANT_ID,
      postedBalanceIdr: initial,
      activeHoldsIdr: 0,
      availableBalanceIdr: initial,
      alertThresholdIdr: alert,
      version: 1,
    });
  }

  /**
   * Per-tenant serialization lock mirroring PostgreSQL `SELECT ... FOR UPDATE` on `wallet_accounts` (T5.1).
   */
  private async withWalletLock<T>(tenantId: string, work: () => Promise<T> | T): Promise<T> {
    const prev = this.walletLocks.get(tenantId) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const next = prev.then(() => gate);
    this.walletLocks.set(tenantId, next);

    await prev;
    try {
      return await work();
    } finally {
      release();
    }
  }

  getWallet(tenantId: string): WalletAccountRecord {
    const wallet = this.wallets.get(tenantId);
    if (!wallet) {
      throw new NotFoundException("Akun dompet deposit tenant tidak ditemukan");
    }
    return { ...wallet };
  }

  /**
   * Creates a RAB quote (Cost + 20% + Tax), enforces <=1.5M vs >1.5M threshold,
   * acquires atomic wallet_hold, checks Anti Split-Ticket (7-day window), and issues 6h Magic Link (T5.1-T5.4).
   */
  async createRabQuote(
    tenantId: string,
    input: CreateRabQuoteInput,
    createdBy: string,
    now = new Date()
  ): Promise<{
    rab: RabQuoteRecord;
    hold: WalletHoldRecord | null;
    magicLinkRawToken: string | null;
    splitTicketAlert: SplitTicketAlert | null;
  }> {
    return this.withWalletLock(tenantId, () => {
      const wallet = this.getWallet(tenantId);
      const breakdown = calculateRabBreakdown(
        input.subtotalCostIdr,
        input.feePct,
        input.taxPct,
        input.approvalThresholdIdr
      );

      const existingVersions = Array.from(this.rabQuotes.values()).filter(
        (r) => r.tenantId === tenantId && r.workOrderId === input.workOrderId
      );
      const versionNo = existingVersions.length + 1;
      const nowIso = now.toISOString();

      // Balance insufficiency handling (PRD Bab 2.1 #4: never allow negative balance)
      if (wallet.availableBalanceIdr < breakdown.totalFinalIdr) {
        if (input.priority === "P1") {
          const unfundedRab: RabQuoteRecord = {
            id: crypto.randomUUID(),
            tenantId,
            workOrderId: input.workOrderId,
            parentWorkOrderId: input.parentWorkOrderId ?? null,
            assetId: input.assetId ?? null,
            versionNo,
            ...breakdown,
            status: "UNFUNDED_EMERGENCY",
            description: input.description,
            evidencePhotoKey: input.evidencePhotoKey ?? null,
            createdBy,
            createdAt: nowIso,
          };
          this.rabQuotes.set(unfundedRab.id, unfundedRab);
          this.outboxEvents.push({
            id: crypto.randomUUID(),
            tenantId,
            eventType: "UNFUNDED_EMERGENCY_ESCALATION",
            payload: {
              rabQuoteId: unfundedRab.id,
              workOrderId: unfundedRab.workOrderId,
              requiredIdr: breakdown.totalFinalIdr,
              availableIdr: wallet.availableBalanceIdr,
            },
            idempotencyKey: `unfunded:${unfundedRab.id}`,
            createdAt: nowIso,
          });
          return {
            rab: unfundedRab,
            hold: null,
            magicLinkRawToken: null,
            splitTicketAlert: this.checkSplitTicket(tenantId, unfundedRab, now),
          };
        }

        throw new UnprocessableEntityException({
          code: "INSUFFICIENT_BALANCE",
          message: "Saldo deposit tersedia tidak mencukupi untuk RAB ini",
          requiredIdr: breakdown.totalFinalIdr,
          availableIdr: wallet.availableBalanceIdr,
        });
      }

      const rab: RabQuoteRecord = {
        id: crypto.randomUUID(),
        tenantId,
        workOrderId: input.workOrderId,
        parentWorkOrderId: input.parentWorkOrderId ?? null,
        assetId: input.assetId ?? null,
        versionNo,
        ...breakdown,
        status: breakdown.requiresApproval ? "AWAITING_APPROVAL" : "APPROVED",
        description: input.description,
        evidencePhotoKey: input.evidencePhotoKey ?? null,
        createdBy,
        createdAt: nowIso,
      };
      this.rabQuotes.set(rab.id, rab);

      // Acquire atomic wallet hold
      const hold: WalletHoldRecord = {
        id: crypto.randomUUID(),
        tenantId,
        walletAccountId: wallet.id,
        rabQuoteId: rab.id,
        amountIdr: breakdown.totalFinalIdr,
        status: "ACTIVE",
        expiresAt: new Date(now.getTime() + MAGIC_LINK_TTL_HOURS * HOUR_MS).toISOString(),
        createdAt: nowIso,
      };
      this.holds.set(hold.id, hold);

      const nextHolds = wallet.activeHoldsIdr + hold.amountIdr;
      this.wallets.set(tenantId, {
        ...wallet,
        activeHoldsIdr: nextHolds,
        availableBalanceIdr: wallet.postedBalanceIdr - nextHolds,
        version: wallet.version + 1,
      });

      // Issue 6-hour single-use Magic Link token if > Rp1.500.000
      let magicLinkRawToken: string | null = null;
      if (breakdown.requiresApproval) {
        magicLinkRawToken = this.issueMagicLinkTokenInternal(tenantId, rab.id, now);
      }

      const splitTicketAlert = this.checkSplitTicket(tenantId, rab, now);
      return { rab, hold, magicLinkRawToken, splitTicketAlert };
    });
  }

  /**
   * Read-only Magic Link preview (GET): NEVER mutates token or RAB state (T5.4).
   */
  previewMagicLink(rawToken: string, now = new Date()): MagicLinkPreview {
    const tokenHash = sha256Hex(rawToken);
    const stored = this.approvalTokens.get(tokenHash);
    if (!stored) {
      return { status: "NOT_FOUND", rabQuote: null, walletSummary: null, expiresAt: null };
    }

    const rab = this.rabQuotes.get(stored.rabQuoteId) ?? null;
    const wallet = this.wallets.get(stored.tenantId) ?? null;
    const walletSummary = wallet
      ? {
          postedBalanceIdr: wallet.postedBalanceIdr,
          activeHoldsIdr: wallet.activeHoldsIdr,
          availableBalanceIdr: wallet.availableBalanceIdr,
        }
      : null;

    if (stored.consumedAt !== null) {
      return { status: "ALREADY_CONSUMED", rabQuote: rab, walletSummary, expiresAt: stored.expiresAt };
    }
    if (now.getTime() > new Date(stored.expiresAt).getTime()) {
      return { status: "EXPIRED", rabQuote: rab, walletSummary, expiresAt: stored.expiresAt };
    }

    return { status: "VALID", rabQuote: rab, walletSummary, expiresAt: stored.expiresAt };
  }

  /**
   * Explicit atomic Magic Link approval confirmation (POST) inside wallet lock (T5.4 & T5.9).
   */
  async confirmMagicLinkApproval(
    rawToken: string,
    input: ConfirmMagicLinkInput,
    now = new Date()
  ): Promise<{ rab: RabQuoteRecord; consumedAt: string }> {
    const tokenHash = sha256Hex(rawToken);
    const initial = this.approvalTokens.get(tokenHash);
    if (!initial) {
      throw new NotFoundException("Tautan persetujuan tidak ditemukan");
    }

    return this.withWalletLock(initial.tenantId, () => {
      const stored = this.approvalTokens.get(tokenHash)!;
      if (stored.consumedAt !== null) {
        throw new ConflictException({
          code: "TOKEN_ALREADY_CONSUMED",
          message: "Tautan persetujuan ini sudah pernah digunakan",
        });
      }
      if (now.getTime() > new Date(stored.expiresAt).getTime()) {
        throw new UnprocessableEntityException({
          code: "TOKEN_EXPIRED",
          message: "Tautan persetujuan sudah kedaluwarsa (batas 6 jam); silakan minta penerbitan ulang",
        });
      }

      const rab = this.rabQuotes.get(stored.rabQuoteId);
      if (!rab || rab.status !== "AWAITING_APPROVAL") {
        throw new ConflictException("RAB tidak lagi berada dalam status AWAITING_APPROVAL");
      }

      const activeHold = Array.from(this.holds.values()).find(
        (h) => h.rabQuoteId === rab.id && h.status === "ACTIVE"
      );
      if (!activeHold) {
        throw new UnprocessableEntityException("Wallet hold untuk RAB ini sudah tidak aktif");
      }

      const consumedAt = now.toISOString();
      this.approvalTokens.set(tokenHash, {
        ...stored,
        consumedAt,
        approvedByMeta: {
          approverName: input.approverName,
          approverRole: input.approverRole,
        },
      });

      const approvedRab: RabQuoteRecord = { ...rab, status: "APPROVED" };
      this.rabQuotes.set(rab.id, approvedRab);
      return { rab: approvedRab, consumedAt };
    });
  }

  /**
   * FINANCE receipt verification & append-only ledger debit (T5.5).
   * Enforces Separation of Duties, idempotencyKey uniqueness, hold consumption & 20% Low Balance alert.
   */
  async verifyReceiptAndDebit(
    tenantId: string,
    input: VerifyReceiptDebitInput,
    financeActorId: string,
    now = new Date()
  ): Promise<{ entry: DepositLedgerEntryRecord; wallet: WalletAccountRecord; idempotentReplay: boolean }> {
    return this.withWalletLock(tenantId, () => {
      const existingEntryId = this.ledgerIdempotency.get(input.idempotencyKey);
      if (existingEntryId) {
        const existing = this.ledgerEntries.get(existingEntryId)!;
        return { entry: existing, wallet: this.getWallet(tenantId), idempotentReplay: true };
      }

      const rab = this.rabQuotes.get(input.rabQuoteId);
      if (!rab || rab.tenantId !== tenantId) {
        throw new NotFoundException("RAB tidak ditemukan");
      }
      if (rab.status !== "APPROVED") {
        throw new UnprocessableEntityException("RAB belum berstatus APPROVED");
      }
      if (rab.createdBy === financeActorId) {
        throw new ForbiddenException(
          "Pemisahan tugas (Separation of Duties): verifikator nota tidak boleh sama dengan pembuat RAB"
        );
      }

      const wallet = this.getWallet(tenantId);
      const activeHold = Array.from(this.holds.values()).find(
        (h) => h.rabQuoteId === rab.id && h.status === "ACTIVE"
      );
      if (!activeHold) {
        throw new ConflictException("Wallet hold tidak ditemukan atau sudah dikonsumsi");
      }

      const debitAmount = input.finalAmountIdr ?? rab.totalFinalIdr;
      const releasedHolds = wallet.activeHoldsIdr - activeHold.amountIdr;
      const nextPosted = wallet.postedBalanceIdr - debitAmount;
      if (nextPosted < releasedHolds || nextPosted < 0) {
        throw new UnprocessableEntityException("Saldo tidak mencukupi untuk nilai nota aktual");
      }

      this.holds.set(activeHold.id, { ...activeHold, status: "CONSUMED" });

      const entry: DepositLedgerEntryRecord = {
        id: crypto.randomUUID(),
        tenantId,
        walletAccountId: wallet.id,
        workOrderId: rab.workOrderId,
        reversalOfId: null,
        idempotencyKey: input.idempotencyKey,
        entryType: "CORRECTIVE_DEBIT",
        direction: "DEBIT",
        amountIdr: debitAmount,
        receiptObjectKey: input.receiptObjectKey,
        verifiedBy: financeActorId,
        createdAt: now.toISOString(),
      };
      this.ledgerEntries.set(entry.id, entry);
      this.ledgerIdempotency.set(input.idempotencyKey, entry.id);

      const updatedWallet: WalletAccountRecord = {
        ...wallet,
        postedBalanceIdr: nextPosted,
        activeHoldsIdr: releasedHolds,
        availableBalanceIdr: nextPosted - releasedHolds,
        version: wallet.version + 1,
      };
      this.wallets.set(tenantId, updatedWallet);

      if (updatedWallet.postedBalanceIdr <= updatedWallet.alertThresholdIdr) {
        this.outboxEvents.push({
          id: crypto.randomUUID(),
          tenantId,
          eventType: "LOW_DEPOSIT_ALERT",
          payload: {
            postedBalanceIdr: updatedWallet.postedBalanceIdr,
            alertThresholdIdr: updatedWallet.alertThresholdIdr,
          },
          idempotencyKey: `low-deposit:${tenantId}:${entry.id}`,
          createdAt: now.toISOString(),
        });
      }

      return { entry, wallet: updatedWallet, idempotentReplay: false };
    });
  }

  /**
   * Append-only reversal entry (never mutates/deletes original ledger row) (T5.5).
   */
  async reverseLedgerEntry(
    tenantId: string,
    input: ReverseLedgerInput,
    financeActorId: string,
    now = new Date()
  ): Promise<{ entry: DepositLedgerEntryRecord; wallet: WalletAccountRecord }> {
    return this.withWalletLock(tenantId, () => {
      const existingId = this.ledgerIdempotency.get(input.idempotencyKey);
      if (existingId) {
        return {
          entry: this.ledgerEntries.get(existingId)!,
          wallet: this.getWallet(tenantId),
        };
      }

      const original = this.ledgerEntries.get(input.originalEntryId);
      if (!original || original.tenantId !== tenantId) {
        throw new NotFoundException("Entri ledger asli tidak ditemukan");
      }

      const wallet = this.getWallet(tenantId);
      const reversalDirection = original.direction === "DEBIT" ? "CREDIT" : "DEBIT";
      const nextPosted =
        reversalDirection === "CREDIT"
          ? wallet.postedBalanceIdr + original.amountIdr
          : wallet.postedBalanceIdr - original.amountIdr;

      if (nextPosted < wallet.activeHoldsIdr) {
        throw new UnprocessableEntityException("Saldo tidak mencukupi untuk reversal debit");
      }

      const entry: DepositLedgerEntryRecord = {
        id: crypto.randomUUID(),
        tenantId,
        walletAccountId: wallet.id,
        workOrderId: original.workOrderId,
        reversalOfId: original.id,
        idempotencyKey: input.idempotencyKey,
        entryType: "REVERSAL",
        direction: reversalDirection,
        amountIdr: original.amountIdr,
        receiptObjectKey: null,
        verifiedBy: financeActorId,
        createdAt: now.toISOString(),
      };
      this.ledgerEntries.set(entry.id, entry);
      this.ledgerIdempotency.set(input.idempotencyKey, entry.id);

      const updatedWallet: WalletAccountRecord = {
        ...wallet,
        postedBalanceIdr: nextPosted,
        availableBalanceIdr: nextPosted - wallet.activeHoldsIdr,
        version: wallet.version + 1,
      };
      this.wallets.set(tenantId, updatedWallet);
      return { entry, wallet: updatedWallet };
    });
  }

  async topUpWallet(
    tenantId: string,
    input: TopUpWalletInput,
    financeActorId: string,
    now = new Date()
  ): Promise<{ entry: DepositLedgerEntryRecord; wallet: WalletAccountRecord }> {
    return this.withWalletLock(tenantId, () => {
      const existingId = this.ledgerIdempotency.get(input.idempotencyKey);
      if (existingId) {
        return {
          entry: this.ledgerEntries.get(existingId)!,
          wallet: this.getWallet(tenantId),
        };
      }

      const wallet = this.getWallet(tenantId);
      const entry: DepositLedgerEntryRecord = {
        id: crypto.randomUUID(),
        tenantId,
        walletAccountId: wallet.id,
        workOrderId: null,
        reversalOfId: null,
        idempotencyKey: input.idempotencyKey,
        entryType: "TOPUP",
        direction: "CREDIT",
        amountIdr: input.amountIdr,
        receiptObjectKey: input.receiptObjectKey,
        verifiedBy: financeActorId,
        createdAt: now.toISOString(),
      };
      this.ledgerEntries.set(entry.id, entry);
      this.ledgerIdempotency.set(input.idempotencyKey, entry.id);

      const nextPosted = wallet.postedBalanceIdr + input.amountIdr;
      const updatedWallet: WalletAccountRecord = {
        ...wallet,
        postedBalanceIdr: nextPosted,
        availableBalanceIdr: nextPosted - wallet.activeHoldsIdr,
        version: wallet.version + 1,
      };
      this.wallets.set(tenantId, updatedWallet);
      return { entry, wallet: updatedWallet };
    });
  }

  /**
   * Monthly Retainer Billing on days 1-5 with pro-rata per activated outlet (T5.6).
   */
  calculateMonthlyRetainerBilling(tenantId: string, billingYearMonth: string): {
    billingYearMonth: string;
    totalBillIdr: number;
    lines: Array<{ outletId: string; outletName: string; activatedAt: string | null; amountIdr: number }>;
  } {
    const tenant = this.tenantsService.getTenant(tenantId);
    const outlets = this.tenantsService
      .listOutlets(tenantId)
      .filter((o) => o.status === "ACTIVE_RETAINER");

    const lines = outlets.map((outlet) => ({
      outletId: outlet.id,
      outletName: outlet.name,
      activatedAt: outlet.activatedAt,
      amountIdr: calculateProRataRetainerIdr(
        tenant.contractConfig.retainerPerOutletIdr,
        outlet.activatedAt,
        billingYearMonth
      ),
    }));

    return {
      billingYearMonth,
      totalBillIdr: lines.reduce((sum, l) => sum + l.amountIdr, 0),
      lines,
    };
  }

  listLedgerEntries(tenantId: string): DepositLedgerEntryRecord[] {
    return Array.from(this.ledgerEntries.values()).filter((e) => e.tenantId === tenantId);
  }

  listOutboxEvents(tenantId: string): FinanceOutboxEvent[] {
    return this.outboxEvents.filter((e) => e.tenantId === tenantId);
  }

  listSplitTicketAlerts(tenantId: string): SplitTicketAlert[] {
    return this.splitTicketAlerts.filter((a) => a.tenantId === tenantId);
  }

  private issueMagicLinkTokenInternal(tenantId: string, rabQuoteId: string, now: Date): string {
    const rawToken = crypto.randomBytes(32).toString("base64url");
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(now.getTime() + MAGIC_LINK_TTL_HOURS * HOUR_MS).toISOString();

    this.approvalTokens.set(tokenHash, {
      id: crypto.randomUUID(),
      tenantId,
      rabQuoteId,
      tokenHash,
      expiresAt,
      consumedAt: null,
      approvedByMeta: null,
      createdAt: now.toISOString(),
    });

    this.outboxEvents.push({
      id: crypto.randomUUID(),
      tenantId,
      eventType: "MAGIC_LINK_ISSUED",
      payload: { rabQuoteId, expiresAt },
      idempotencyKey: `magic-link:${rabQuoteId}:${tokenHash.slice(0, 12)}`,
      createdAt: now.toISOString(),
    });
    return rawToken;
  }

  private checkSplitTicket(
    tenantId: string,
    rab: RabQuoteRecord,
    now: Date
  ): SplitTicketAlert | null {
    if (!rab.assetId) return null;
    const cutoffMs = now.getTime() - SEVEN_DAYS_MS;
    const recentCount = Array.from(this.rabQuotes.values()).filter(
      (r) =>
        r.tenantId === tenantId &&
        r.assetId === rab.assetId &&
        new Date(r.createdAt).getTime() >= cutoffMs
    ).length;

    if (recentCount >= 2) {
      const alert: SplitTicketAlert = {
        id: crypto.randomUUID(),
        tenantId,
        assetId: rab.assetId,
        rabQuoteId: rab.id,
        countIn7Days: recentCount,
        createdAt: now.toISOString(),
      };
      this.splitTicketAlerts.push(alert);
      return alert;
    }
    return null;
  }
}
