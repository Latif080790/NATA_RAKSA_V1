import { z } from "zod";
import { BaliZoneSchema, OutletStatusSchema } from "./index.js";

export const ContractConfigSchema = z.object({
  version: z.number().int().min(1),
  retainerPerOutletIdr: z.number().int().nonnegative(),
  auditFeePerOutletIdr: z.number().int().nonnegative().default(1_000_000),
  depositInitialIdr: z.number().int().nonnegative(),
  depositAlertPct: z.number().int().min(5).max(50).default(20),
  approvalThresholdIdr: z.number().int().positive().default(1_500_000),
  feePct: z.number().int().min(0).max(50).default(20),
  taxPct: z.number().int().min(0).max(30).default(0),
});

export type ContractConfig = z.infer<typeof ContractConfigSchema>;

export const CreateTenantSchema = z.object({
  name: z.string().trim().min(2).max(120),
  industryCode: z.string().trim().min(2).max(20).default("FNB"),
  contractStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  contractEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  contractConfig: ContractConfigSchema,
});

export type CreateTenantInput = z.infer<typeof CreateTenantSchema>;

export const UpdateContractSchema = z.object({
  contractConfig: ContractConfigSchema.omit({ version: true }),
  reason: z.string().trim().min(5).max(300),
});

export type UpdateContractInput = z.infer<typeof UpdateContractSchema>;

export const CreateOutletSchema = z.object({
  name: z.string().trim().min(2).max(120),
  zone: BaliZoneSchema,
});

export type CreateOutletInput = z.infer<typeof CreateOutletSchema>;

export interface TenantRecord {
  id: string;
  name: string;
  industryCode: string;
  contractStart: string;
  contractEnd: string;
  status: "ACTIVE" | "SUSPENDED" | "ARCHIVED";
  contractConfig: ContractConfig;
  createdAt: string;
}

export interface OutletRecord {
  id: string;
  tenantId: string;
  name: string;
  zone: z.infer<typeof BaliZoneSchema>;
  status: z.infer<typeof OutletStatusSchema>;
  activatedAt: string | null;
  bastDocumentKey: string | null;
  createdAt: string;
}

export interface ContractSnapshot {
  capturedAt: string;
  tenantId: string;
  contractVersion: number;
  retainerPerOutletIdr: number;
  depositAlertPct: number;
  approvalThresholdIdr: number;
  feePct: number;
  taxPct: number;
}

/**
 * Generates an immutable rules_snapshot JSONB payload attached to tickets, WOs, and RABs (PRD Bab 1.2).
 */
export function createContractSnapshot(
  tenantId: string,
  config: ContractConfig,
  now = new Date()
): ContractSnapshot {
  const valid = ContractConfigSchema.parse(config);
  return {
    capturedAt: now.toISOString(),
    tenantId,
    contractVersion: valid.version,
    retainerPerOutletIdr: valid.retainerPerOutletIdr,
    depositAlertPct: valid.depositAlertPct,
    approvalThresholdIdr: valid.approvalThresholdIdr,
    feePct: valid.feePct,
    taxPct: valid.taxPct,
  };
}
