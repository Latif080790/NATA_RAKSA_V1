import { z } from "zod";

export const OfflineQueueStateSchema = z.enum([
  "draft_local",
  "queued",
  "uploading",
  "uploaded",
  "acknowledged",
  "failed_retryable",
]);
export type OfflineQueueState = z.infer<typeof OfflineQueueStateSchema>;

export const MediaStageSchema = z.enum([
  "BEFORE",
  "DURING",
  "AFTER",
  "RECEIPT",
  "BAST",
]);
export type MediaStage = z.infer<typeof MediaStageSchema>;

export const OutletSignatureStatusSchema = z.enum([
  "PENDING",
  "SIGNED",
  "DEFERRED",
  "REFUSED",
]);
export type OutletSignatureStatus = z.infer<typeof OutletSignatureStatusSchema>;

export const QcStatusSchema = z.enum([
  "PENDING_QC",
  "APPROVED_COMPLETED",
  "REVISION_REQUIRED",
]);
export type QcStatus = z.infer<typeof QcStatusSchema>;

export const MAX_FIELD_PHOTO_BYTES = 400 * 1024; // 400 KB target (PRD Bab 7.2 & 8.1)
export const MAX_FIELD_PHOTO_DIMENSION_PX = 1600;

export const FieldPhotoEvidenceSchema = z.object({
  mediaUploadId: z.string().uuid(),
  stage: z.enum(["BEFORE", "DURING", "AFTER"]),
  objectKey: z.string().trim().min(5).max(300),
  sha256Hash: z.string().regex(/^[a-f0-9]{64}$/i, "SHA-256 hash harus 64 karakter hex"),
  sizeBytes: z.number().int().positive().max(MAX_FIELD_PHOTO_BYTES),
  clientCapturedAt: z.string().datetime({ offset: true }).optional(),
});
export type FieldPhotoEvidence = z.infer<typeof FieldPhotoEvidenceSchema>;

export const SubmitFieldProofSchema = z.object({
  clientOperationId: z.string().uuid(),
  workOrderId: z.string().uuid(),
  checklistCompleted: z.boolean(),
  workNotes: z.string().trim().min(5).max(1000),
  photos: z.array(FieldPhotoEvidenceSchema).min(2),
});
export type SubmitFieldProofInput = z.infer<typeof SubmitFieldProofSchema>;

export const RecordOutletSignatureSchema = z.object({
  status: z.enum(["SIGNED", "DEFERRED", "REFUSED"]),
  signerName: z.string().trim().max(120).optional(),
  signatureObjectKey: z.string().trim().max(300).optional(),
  reason: z.string().trim().max(300).optional(),
});
export type RecordOutletSignatureInput = z.infer<typeof RecordOutletSignatureSchema>;

export const ReviewQcSchema = z.object({
  decision: z.enum(["APPROVED_COMPLETED", "REVISION_REQUIRED"]),
  notes: z.string().trim().min(3).max(500),
});
export type ReviewQcInput = z.infer<typeof ReviewQcSchema>;

export interface FieldSubmissionRecord {
  id: string;
  tenantId: string;
  workOrderId: string;
  technicianId: string;
  clientOperationId: string;
  workNotes: string;
  photos: Array<FieldPhotoEvidence & { serverReceivedAt: string }>;
  signatureStatus: OutletSignatureStatus;
  signatureReason: string | null;
  signerName: string | null;
  qcStatus: QcStatus;
  qcReviewerId: string | null;
  qcNotes: string | null;
  serverReceivedAt: string;
  qcReviewedAt: string | null;
}
