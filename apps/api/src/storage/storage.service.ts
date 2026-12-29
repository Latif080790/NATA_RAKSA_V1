import crypto from "node:crypto";
import { BadRequestException, ForbiddenException, Injectable } from "@nestjs/common";

export const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "application/pdf",
]);

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB hard cap (client compresses to <= 400 KB)
export const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB for BAST / executive reports
export const PRESIGNED_URL_TTL_SECONDS = 900; // 15 minutes (PRD Bab 7.3)

export interface StorageConfig {
  endpoint: string;
  region: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
}

export interface PresignUploadRequest {
  tenantId: string;
  category: "audit" | "work-orders" | "receipts" | "bast" | "reports";
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface PresignedUrlResult {
  objectKey: string;
  url: string;
  expiresInSeconds: number;
  method: "PUT" | "GET";
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function sha256Hex(data: string): string {
  return crypto.createHash("sha256").update(data, "utf8").digest("hex");
}

function sanitizeFileName(raw: string): string {
  const base = raw.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.{2,}/g, "_");
  return base.slice(0, 120) || "file";
}

@Injectable()
export class StorageService {
  private readonly config: StorageConfig;

  constructor(config?: Partial<StorageConfig>) {
    this.config = {
      endpoint: config?.endpoint ?? process.env.S3_ENDPOINT ?? "http://localhost:9000",
      region: config?.region ?? process.env.S3_REGION ?? "ap-southeast-1",
      bucket: config?.bucket ?? process.env.S3_BUCKET ?? "nata-raksa-private",
      accessKey: config?.accessKey ?? process.env.S3_ACCESS_KEY ?? "minioadmin",
      secretKey: config?.secretKey ?? process.env.S3_SECRET_KEY ?? "minioadmin123",
    };
  }

  validateUpload(req: PresignUploadRequest): void {
    if (!ALLOWED_MIME_TYPES.has(req.mimeType)) {
      throw new BadRequestException("Tipe berkas tidak diizinkan (hanya JPEG, PNG, atau PDF)");
    }
    const maxBytes = req.mimeType === "application/pdf" ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
    if (req.sizeBytes <= 0 || req.sizeBytes > maxBytes) {
      throw new BadRequestException(`Ukuran berkas melebihi batas (${maxBytes} byte)`);
    }
  }

  createUploadPresignedUrl(req: PresignUploadRequest, now = new Date()): PresignedUrlResult {
    this.validateUpload(req);
    const safeName = sanitizeFileName(req.fileName);
    const uniquePrefix = crypto.randomUUID();
    const objectKey = `${req.tenantId}/${req.category}/${uniquePrefix}-${safeName}`;
    const url = this.signUrl("PUT", objectKey, now);

    return {
      objectKey,
      url,
      expiresInSeconds: PRESIGNED_URL_TTL_SECONDS,
      method: "PUT",
    };
  }

  createDownloadPresignedUrl(
    tenantId: string,
    objectKey: string,
    now = new Date()
  ): PresignedUrlResult {
    if (!objectKey.startsWith(`${tenantId}/`) || objectKey.includes("..")) {
      throw new ForbiddenException("Akses lintas tenant atau path tidak valid ditolak");
    }
    return {
      objectKey,
      url: this.signUrl("GET", objectKey, now),
      expiresInSeconds: PRESIGNED_URL_TTL_SECONDS,
      method: "GET",
    };
  }

  private signUrl(method: "GET" | "PUT", objectKey: string, now: Date): string {
    const endpointUrl = new URL(this.config.endpoint);
    const host = endpointUrl.host;
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const dateStamp = amzDate.slice(0, 8);
    const credentialScope = `${dateStamp}/${this.config.region}/s3/aws4_request`;
    const encodedKey = objectKey
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/");
    const canonicalUri = `/${encodeURIComponent(this.config.bucket)}/${encodedKey}`;

    const queryParams = new URLSearchParams({
      "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
      "X-Amz-Credential": `${this.config.accessKey}/${credentialScope}`,
      "X-Amz-Date": amzDate,
      "X-Amz-Expires": String(PRESIGNED_URL_TTL_SECONDS),
      "X-Amz-SignedHeaders": "host",
    });
    queryParams.sort();

    const canonicalRequest = [
      method,
      canonicalUri,
      queryParams.toString(),
      `host:${host}\n`,
      "host",
      "UNSIGNED-PAYLOAD",
    ].join("\n");

    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join("\n");

    const kDate = hmacSha256(`AWS4${this.config.secretKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, this.config.region);
    const kService = hmacSha256(kRegion, "s3");
    const kSigning = hmacSha256(kService, "aws4_request");
    const signature = crypto
      .createHmac("sha256", kSigning)
      .update(stringToSign, "utf8")
      .digest("hex");

    queryParams.set("X-Amz-Signature", signature);
    return `${endpointUrl.origin}${canonicalUri}?${queryParams.toString()}`;
  }
}
