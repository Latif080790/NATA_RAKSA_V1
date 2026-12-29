import { describe, expect, it } from "vitest";
import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { PRESIGNED_URL_TTL_SECONDS, StorageService } from "./storage.service.js";

describe("StorageService S3/R2 Pre-Signed URL (T1.4)", () => {
  const storage = new StorageService({
    endpoint: "https://s3.example.test",
    region: "ap-southeast-1",
    bucket: "nata-raksa-private",
    accessKey: "test-key",
    secretKey: "test-secret",
  });

  const tenantA = "11111111-1111-4111-8111-111111111111";
  const tenantB = "22222222-2222-4222-8222-222222222222";

  it("generates tenant-scoped 15-minute PUT pre-signed URLs for valid JPEG/PNG/PDF", () => {
    const res = storage.createUploadPresignedUrl({
      tenantId: tenantA,
      category: "receipts",
      fileName: "nota belanja #1.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 350_000,
    });

    expect(res.objectKey.startsWith(`${tenantA}/receipts/`)).toBe(true);
    expect(res.expiresInSeconds).toBe(PRESIGNED_URL_TTL_SECONDS);
    expect(res.url).toContain("X-Amz-Expires=900");
    expect(res.url).toContain("X-Amz-Signature=");
  });

  it("rejects disallowed MIME types and oversized files", () => {
    expect(() =>
      storage.createUploadPresignedUrl({
        tenantId: tenantA,
        category: "audit",
        fileName: "script.exe",
        mimeType: "application/octet-stream",
        sizeBytes: 1000,
      })
    ).toThrow(BadRequestException);

    expect(() =>
      storage.createUploadPresignedUrl({
        tenantId: tenantA,
        category: "audit",
        fileName: "huge.jpg",
        mimeType: "image/jpeg",
        sizeBytes: 5 * 1024 * 1024,
      })
    ).toThrow(BadRequestException);
  });

  it("blocks cross-tenant and directory traversal download URL requests", () => {
    const keyA = `${tenantA}/bast/doc.pdf`;
    expect(storage.createDownloadPresignedUrl(tenantA, keyA).method).toBe("GET");
    expect(() => storage.createDownloadPresignedUrl(tenantB, keyA)).toThrow(ForbiddenException);
    expect(() =>
      storage.createDownloadPresignedUrl(tenantA, `${tenantA}/../${tenantB}/secret.pdf`)
    ).toThrow(ForbiddenException);
  });
});
