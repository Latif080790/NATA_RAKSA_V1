import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { BadRequestException, ConflictException } from "@nestjs/common";
import { BAKMI_AKIU_TENANT_ID } from "../db/seed-bakmi-akiu.js";
import { FieldService } from "./field.service.js";

const validHash = "a".repeat(64);

describe("FieldService Split Completion, Idempotent Sync & PIC QC Review (T6.6 & T6.8)", () => {
  const techId = "30000000-0000-4000-8000-000000000003";
  const picId = "30000000-0000-4000-8000-000000000002";

  it("requires BEFORE + AFTER photos & checklist, sets authoritative serverReceivedAt, and deduplicates retries", () => {
    const svc = new FieldService();
    const woId = crypto.randomUUID();

    // Missing AFTER photo -> rejected
    expect(() =>
      svc.submitFieldProof(
        BAKMI_AKIU_TENANT_ID,
        {
          clientOperationId: crypto.randomUUID(),
          workOrderId: woId,
          checklistCompleted: true,
          workNotes: "Pembersihan saluran grease trap selesai",
          photos: [
            {
              mediaUploadId: crypto.randomUUID(),
              stage: "BEFORE",
              objectKey: `${BAKMI_AKIU_TENANT_ID}/work-orders/b1.jpg`,
              sha256Hash: validHash,
              sizeBytes: 180_000,
            },
            {
              mediaUploadId: crypto.randomUUID(),
              stage: "DURING",
              objectKey: `${BAKMI_AKIU_TENANT_ID}/work-orders/d1.jpg`,
              sha256Hash: validHash,
              sizeBytes: 190_000,
            },
          ],
        },
        techId
      )
    ).toThrow(BadRequestException);

    const opId = crypto.randomUUID();
    const serverTime = new Date("2027-01-08T04:15:00.000Z");
    const first = svc.submitFieldProof(
      BAKMI_AKIU_TENANT_ID,
      {
        clientOperationId: opId,
        workOrderId: woId,
        checklistCompleted: true,
        workNotes: "Perbaikan kebocoran pipa selesai diuji tekan",
        photos: [
          {
            mediaUploadId: crypto.randomUUID(),
            stage: "BEFORE",
            objectKey: `${BAKMI_AKIU_TENANT_ID}/work-orders/before.jpg`,
            sha256Hash: validHash,
            sizeBytes: 210_000,
            clientCapturedAt: "2027-01-08T03:00:00+08:00",
          },
          {
            mediaUploadId: crypto.randomUUID(),
            stage: "AFTER",
            objectKey: `${BAKMI_AKIU_TENANT_ID}/work-orders/after.jpg`,
            sha256Hash: validHash,
            sizeBytes: 205_000,
            clientCapturedAt: "2027-01-08T04:00:00+08:00",
          },
        ],
      },
      techId,
      serverTime
    );

    expect(first.idempotentReplay).toBe(false);
    expect(first.submission.qcStatus).toBe("PENDING_QC");
    expect(first.submission.signatureStatus).toBe("PENDING");
    expect(first.submission.serverReceivedAt).toBe(serverTime.toISOString());

    // Offline retry with same clientOperationId -> idempotent replay
    const replay = svc.submitFieldProof(
      BAKMI_AKIU_TENANT_ID,
      {
        clientOperationId: opId,
        workOrderId: woId,
        checklistCompleted: true,
        workNotes: "Perbaikan kebocoran pipa selesai diuji tekan",
        photos: first.submission.photos,
      },
      techId
    );
    expect(replay.idempotentReplay).toBe(true);
    expect(replay.submission.id).toBe(first.submission.id);
  });

  it("supports separate DEFERRED/REFUSED outlet signature and PIC QC approval/revision", () => {
    const svc = new FieldService();
    const { submission } = svc.submitFieldProof(
      BAKMI_AKIU_TENANT_ID,
      {
        clientOperationId: crypto.randomUUID(),
        workOrderId: crypto.randomUUID(),
        checklistCompleted: true,
        workNotes: "Penggantian MCB selesai",
        photos: [
          {
            mediaUploadId: crypto.randomUUID(),
            stage: "BEFORE",
            objectKey: `${BAKMI_AKIU_TENANT_ID}/work-orders/b.jpg`,
            sha256Hash: validHash,
            sizeBytes: 150_000,
          },
          {
            mediaUploadId: crypto.randomUUID(),
            stage: "AFTER",
            objectKey: `${BAKMI_AKIU_TENANT_ID}/work-orders/a.jpg`,
            sha256Hash: validHash,
            sizeBytes: 160_000,
          },
        ],
      },
      techId
    );

    // Deferred without reason -> rejected
    expect(() =>
      svc.recordOutletSignature(BAKMI_AKIU_TENANT_ID, submission.id, { status: "DEFERRED" })
    ).toThrow(BadRequestException);

    const deferred = svc.recordOutletSignature(BAKMI_AKIU_TENANT_ID, submission.id, {
      status: "DEFERRED",
      reason: "Kepala outlet sedang libur, TTD menyusul via portal",
    });
    expect(deferred.signatureStatus).toBe("DEFERRED");

    // PIC requests revision first, then approves
    const rev = svc.reviewQc(
      BAKMI_AKIU_TENANT_ID,
      submission.id,
      { decision: "REVISION_REQUIRED", notes: "Lengkapi foto close-up label MCB" },
      picId
    );
    expect(rev.qcStatus).toBe("REVISION_REQUIRED");

    const approved = svc.reviewQc(
      BAKMI_AKIU_TENANT_ID,
      submission.id,
      { decision: "APPROVED_COMPLETED", notes: "Foto lengkap dan rapi" },
      picId
    );
    expect(approved.qcStatus).toBe("APPROVED_COMPLETED");

    // Re-reviewing after APPROVED_COMPLETED -> 409 Conflict
    expect(() =>
      svc.reviewQc(
        BAKMI_AKIU_TENANT_ID,
        submission.id,
        { decision: "APPROVED_COMPLETED", notes: "Double approve" },
        picId
      )
    ).toThrow(ConflictException);
  });
});
