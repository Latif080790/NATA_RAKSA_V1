import crypto from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  FieldSubmissionRecord,
  RecordOutletSignatureInput,
  ReviewQcInput,
  SubmitFieldProofInput,
} from "@nata-raksa/shared";

@Injectable()
export class FieldService {
  private readonly submissions = new Map<string, FieldSubmissionRecord>();
  private readonly opIndex = new Map<string, string>();
  private readonly uploadedMediaIds = new Set<string>();

  /**
   * "Selesai Kerjakan (Simpan Bukti)" — locks BEFORE/AFTER photos + checklist into PENDING_QC
   * independently of outlet manager signature (Split Completion, PRD Bab 4.2 #5 & T6.6/T6.8).
   */
  submitFieldProof(
    tenantId: string,
    input: SubmitFieldProofInput,
    technicianId: string,
    now = new Date()
  ): { submission: FieldSubmissionRecord; idempotentReplay: boolean } {
    const existingId = this.opIndex.get(input.clientOperationId);
    if (existingId) {
      const existing = this.submissions.get(existingId);
      if (existing && existing.tenantId === tenantId) {
        return { submission: existing, idempotentReplay: true };
      }
    }

    if (!input.checklistCompleted) {
      throw new BadRequestException("Checklist digital lapangan wajib diselesaikan sebelum simpan bukti");
    }

    const hasBefore = input.photos.some((p) => p.stage === "BEFORE");
    const hasAfter = input.photos.some((p) => p.stage === "AFTER");
    if (!hasBefore || !hasAfter) {
      throw new BadRequestException("Foto BEFORE dan AFTER wajib dilampirkan pada bukti penyelesaian");
    }

    const serverReceivedAt = now.toISOString();
    const dedupedPhotos = input.photos.map((photo) => {
      this.uploadedMediaIds.add(photo.mediaUploadId);
      return {
        ...photo,
        serverReceivedAt, // Authoritative server timestamp (PRD Bab 7.2)
      };
    });

    const record: FieldSubmissionRecord = {
      id: crypto.randomUUID(),
      tenantId,
      workOrderId: input.workOrderId,
      technicianId,
      clientOperationId: input.clientOperationId,
      workNotes: input.workNotes,
      photos: dedupedPhotos,
      signatureStatus: "PENDING",
      signatureReason: null,
      signerName: null,
      qcStatus: "PENDING_QC",
      qcReviewerId: null,
      qcNotes: null,
      serverReceivedAt,
      qcReviewedAt: null,
    };

    this.submissions.set(record.id, record);
    this.opIndex.set(input.clientOperationId, record.id);
    return { submission: record, idempotentReplay: false };
  }

  /**
   * "Minta TTD Outlet" — separate step supporting SIGNED, DEFERRED, or REFUSED states (T6.6).
   */
  recordOutletSignature(
    tenantId: string,
    submissionId: string,
    input: RecordOutletSignatureInput
  ): FieldSubmissionRecord {
    const current = this.getSubmission(tenantId, submissionId);

    if (input.status === "SIGNED" && (!input.signerName?.trim() || !input.signatureObjectKey?.trim())) {
      throw new BadRequestException("Nama penandatangan dan berkas TTD wajib diisi untuk status SIGNED");
    }
    if ((input.status === "DEFERRED" || input.status === "REFUSED") && !input.reason?.trim()) {
      throw new BadRequestException("Alasan wajib diisi jika TTD outlet ditunda atau ditolak");
    }

    const updated: FieldSubmissionRecord = {
      ...current,
      signatureStatus: input.status,
      signerName: input.signerName?.trim() ?? null,
      signatureReason: input.reason?.trim() ?? null,
    };
    this.submissions.set(submissionId, updated);
    return updated;
  }

  /**
   * TECHNICAL_PIC Quality Control Review before final WO closure (T6.8).
   */
  reviewQc(
    tenantId: string,
    submissionId: string,
    input: ReviewQcInput,
    picId: string,
    now = new Date()
  ): FieldSubmissionRecord {
    const current = this.getSubmission(tenantId, submissionId);
    if (current.qcStatus === "APPROVED_COMPLETED") {
      throw new ConflictException("QC Work Order ini sudah disetujui selesai sebelumnya");
    }

    const updated: FieldSubmissionRecord = {
      ...current,
      qcStatus: input.decision,
      qcReviewerId: picId,
      qcNotes: input.notes,
      qcReviewedAt: now.toISOString(),
    };
    this.submissions.set(submissionId, updated);
    return updated;
  }

  getSubmission(tenantId: string, submissionId: string): FieldSubmissionRecord {
    const sub = this.submissions.get(submissionId);
    if (!sub || sub.tenantId !== tenantId) {
      throw new NotFoundException("Bukti pekerjaan lapangan tidak ditemukan");
    }
    return sub;
  }

  listSubmissions(tenantId: string): FieldSubmissionRecord[] {
    return Array.from(this.submissions.values()).filter((s) => s.tenantId === tenantId);
  }
}
