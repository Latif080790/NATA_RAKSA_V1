import { z } from "zod";
import { PrioritySchema } from "./enums.js";

export const RabStatusSchema = z.enum([
  "DRAFT",
  "AWAITING_APPROVAL",
  "APPROVED",
  "REJECTED",
  "UNFUNDED_EMERGENCY",
]);
export type RabStatus = z.infer<typeof RabStatusSchema>;

export const WalletHoldStatusSchema = z.enum([
  "ACTIVE",
  "CONSUMED",
  "RELEASED",
  "EXPIRED",
]);
export type WalletHoldStatus = z.infer<typeof WalletHoldStatusSchema>;

export const LedgerEntryTypeSchema = z.enum([
  "TOPUP",
  "CORRECTIVE_DEBIT",
  "REVERSAL",
]);
export type LedgerEntryType = z.infer<typeof LedgerEntryTypeSchema>;

export const CreateRabQuoteSchema = z.object({
  workOrderId: z.string().uuid(),
  parentWorkOrderId: z.string().uuid().nullable().optional(),
  assetId: z.string().uuid().nullable().optional(),
  priority: PrioritySchema.default("P2"),
  subtotalCostIdr: z.number().int().positive(),
  feePct: z.number().int().min(0).max(50).default(20),
  taxPct: z.number().int().min(0).max(30).default(0),
  approvalThresholdIdr: z.number().int().positive().default(1_500_000),
  description: z.string().trim().min(4).max(500),
  evidencePhotoKey: z.string().trim().min(4).max(300).optional(),
});
export type CreateRabQuoteInput = z.infer<typeof CreateRabQuoteSchema>;

export const ConfirmMagicLinkSchema = z.object({
  approverName: z.string().trim().min(2).max(120),
  approverRole: z.enum(["CLIENT_HQ", "OWNER_ADMIN"]).default("CLIENT_HQ"),
});
export type ConfirmMagicLinkInput = z.infer<typeof ConfirmMagicLinkSchema>;

export const VerifyReceiptDebitSchema = z.object({
  rabQuoteId: z.string().uuid(),
  idempotencyKey: z.string().trim().min(8).max(120),
  receiptObjectKey: z.string().trim().min(5).max(300),
  finalAmountIdr: z.number().int().positive().optional(),
});
export type VerifyReceiptDebitInput = z.infer<typeof VerifyReceiptDebitSchema>;

export const TopUpWalletSchema = z.object({
  amountIdr: z.number().int().positive(),
  idempotencyKey: z.string().trim().min(8).max(120),
  receiptObjectKey: z.string().trim().min(5).max(300),
});
export type TopUpWalletInput = z.infer<typeof TopUpWalletSchema>;

export const ReverseLedgerSchema = z.object({
  originalEntryId: z.string().uuid(),
  idempotencyKey: z.string().trim().min(8).max(120),
  reason: z.string().trim().min(5).max(300),
});
export type ReverseLedgerInput = z.infer<typeof ReverseLedgerSchema>;

export interface RabBreakdown {
  subtotalCostIdr: number;
  feeIdr: number;
  taxIdr: number;
  totalFinalIdr: number;
  requiresApproval: boolean;
}

export interface WalletAccountRecord {
  id: string;
  tenantId: string;
  postedBalanceIdr: number;
  activeHoldsIdr: number;
  availableBalanceIdr: number;
  alertThresholdIdr: number;
  version: number;
}

export interface WalletHoldRecord {
  id: string;
  tenantId: string;
  walletAccountId: string;
  rabQuoteId: string;
  amountIdr: number;
  status: WalletHoldStatus;
  expiresAt: string;
  createdAt: string;
}

export interface RabQuoteRecord {
  id: string;
  tenantId: string;
  workOrderId: string;
  parentWorkOrderId: string | null;
  assetId: string | null;
  versionNo: number;
  subtotalCostIdr: number;
  feeIdr: number;
  taxIdr: number;
  totalFinalIdr: number;
  requiresApproval: boolean;
  status: RabStatus;
  description: string;
  evidencePhotoKey: string | null;
  createdBy: string;
  createdAt: string;
}

export interface DepositLedgerEntryRecord {
  id: string;
  tenantId: string;
  walletAccountId: string;
  workOrderId: string | null;
  reversalOfId: string | null;
  idempotencyKey: string;
  entryType: LedgerEntryType;
  direction: "CREDIT" | "DEBIT";
  amountIdr: number;
  receiptObjectKey: string | null;
  verifiedBy: string;
  createdAt: string;
}

export interface MagicLinkPreview {
  status: "VALID" | "EXPIRED" | "ALREADY_CONSUMED" | "NOT_FOUND";
  rabQuote: RabQuoteRecord | null;
  walletSummary: {
    postedBalanceIdr: number;
    activeHoldsIdr: number;
    availableBalanceIdr: number;
  } | null;
  expiresAt: string | null;
}

/**
 * Pure integer RAB breakdown calculator (Cost + Fee 20% + Tax, uniform <=1.5M vs >1.5M threshold).
 */
export function calculateRabBreakdown(
  subtotalCostIdr: number,
  feePct = 20,
  taxPct = 0,
  approvalThresholdIdr = 1_500_000
): RabBreakdown {
  const safeSub = Math.trunc(subtotalCostIdr);
  const feeIdr = Math.round((safeSub * feePct) / 100);
  const taxIdr = Math.round(((safeSub + feeIdr) * taxPct) / 100);
  const totalFinalIdr = safeSub + feeIdr + taxIdr;
  return {
    subtotalCostIdr: safeSub,
    feeIdr,
    taxIdr,
    totalFinalIdr,
    requiresApproval: totalFinalIdr > approvalThresholdIdr,
  };
}

/**
 * Pure pro-rata monthly retainer calculator for billing on days 1-5 (PRD Bab 2.1 #2 & Bab 3 finance).
 */
export function calculateProRataRetainerIdr(
  monthlyRetainerIdr: number,
  activatedAtIso: string | null,
  billingYearMonth: string
): number {
  if (!activatedAtIso) return 0;
  const [yStr, mStr] = billingYearMonth.split("-");
  const billYear = Number(yStr);
  const billMonth = Number(mStr); // 1..12
  if (!billYear || !billMonth) return 0;

  // Convert activatedAt to WITA (UTC+8) calendar date
  const witaDate = new Date(new Date(activatedAtIso).getTime() + 8 * 60 * 60 * 1000);
  const actYear = witaDate.getUTCFullYear();
  const actMonth = witaDate.getUTCMonth() + 1;
  const actDay = witaDate.getUTCDate();

  if (actYear > billYear || (actYear === billYear && actMonth > billMonth)) {
    return 0; // Not yet active during billing month
  }
  if (actYear < billYear || actMonth < billMonth) {
    return Math.trunc(monthlyRetainerIdr); // Active full month
  }

  // Activated during this exact month -> pro-rata inclusive of activation day
  const daysInMonth = new Date(Date.UTC(billYear, billMonth, 0)).getUTCDate();
  const activeDays = daysInMonth - actDay + 1;
  return Math.round((Math.trunc(monthlyRetainerIdr) * activeDays) / daysInMonth);
}
