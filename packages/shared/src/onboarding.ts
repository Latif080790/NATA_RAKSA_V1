import { z } from "zod";
import { HealthStatusSchema } from "./enums.js";

export const AssetCategorySchema = z.enum([
  "PLUMBING",
  "HVAC",
  "ELECTRICAL",
  "CIVIL",
]);

export type AssetCategory = z.infer<typeof AssetCategorySchema>;

export const FindingStatusSchema = z.enum(["OPEN", "VERIFIED_CLOSED"]);
export type FindingStatus = z.infer<typeof FindingStatusSchema>;

export const RegisterAssetSchema = z.object({
  outletId: z.string().uuid(),
  category: AssetCategorySchema,
  name: z.string().trim().min(2).max(140),
  healthStatus: HealthStatusSchema.default("GREEN"),
});

export type RegisterAssetInput = z.infer<typeof RegisterAssetSchema>;

export const CreateAuditFindingSchema = z.object({
  outletId: z.string().uuid(),
  assetId: z.string().uuid(),
  severity: HealthStatusSchema,
  description: z.string().trim().min(5).max(500),
  photoObjectKey: z.string().trim().min(5).max(300),
  rabEstimateIdr: z.number().int().nonnegative().default(0),
});

export type CreateAuditFindingInput = z.infer<typeof CreateAuditFindingSchema>;

export const CloseAuditFindingSchema = z.object({
  afterPhotoObjectKey: z.string().trim().min(5).max(300),
  verifiedByPicId: z.string().uuid(),
  notes: z.string().trim().max(300).optional(),
});

export type CloseAuditFindingInput = z.infer<typeof CloseAuditFindingSchema>;

export const SignBastSchema = z.object({
  bastDocumentKey: z.string().trim().min(5).max(300),
  signerName: z.string().trim().min(2).max(120),
  signerRole: z.enum(["OUTLET_MANAGER", "CLIENT_HQ"]),
});

export type SignBastInput = z.infer<typeof SignBastSchema>;

export interface AssetRecord {
  id: string;
  tenantId: string;
  outletId: string;
  qrToken: string;
  category: AssetCategory;
  name: string;
  healthStatus: z.infer<typeof HealthStatusSchema>;
  createdAt: string;
}

export interface AuditFindingRecord {
  id: string;
  tenantId: string;
  outletId: string;
  assetId: string;
  severity: z.infer<typeof HealthStatusSchema>;
  description: string;
  photoObjectKey: string;
  afterPhotoObjectKey: string | null;
  verifiedByPicId: string | null;
  rabEstimateIdr: number;
  status: FindingStatus;
  createdAt: string;
  closedAt: string | null;
}

export interface OutletHealthReport {
  outletId: string;
  totalAssets: number;
  redOpen: number;
  yellowOpen: number;
  greenCount: number;
  totalRemediationEstimateIdr: number;
  bastSigned: boolean;
  bastDocumentKey: string | null;
  canActivateRetainer: boolean;
  blockReason: string | null;
}
