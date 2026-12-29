import crypto from "node:crypto";
import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import type {
  AssetRecord,
  AuditFindingRecord,
  CloseAuditFindingInput,
  CreateAuditFindingInput,
  OutletHealthReport,
  OutletRecord,
  RegisterAssetInput,
  SignBastInput,
} from "@nata-raksa/shared";
import { TenantsService } from "../tenants/tenants.service.js";

export interface ActivationAuditEntry {
  id: string;
  tenantId: string;
  outletId: string;
  actorId: string;
  action: "BAST_SIGNED" | "OUTLET_ACTIVATED";
  metadata: Record<string, string | number | boolean>;
  timestamp: string;
}

/**
 * Generates an opaque, non-sequential QR token with >= 128-bit cryptographic entropy (T2.1).
 */
export function generateOpaqueQrToken(): string {
  return `nr_${crypto.randomBytes(16).toString("base64url")}`;
}

@Injectable()
export class OnboardingService {
  private readonly assets = new Map<string, AssetRecord>();
  private readonly findings = new Map<string, AuditFindingRecord>();
  private readonly auditTrail: ActivationAuditEntry[] = [];

  constructor(private readonly tenantsService: TenantsService) {}

  registerAsset(tenantId: string, input: RegisterAssetInput): AssetRecord {
    this.tenantsService.getOutlet(tenantId, input.outletId);

    const record: AssetRecord = {
      id: crypto.randomUUID(),
      tenantId,
      outletId: input.outletId,
      qrToken: generateOpaqueQrToken(),
      category: input.category,
      name: input.name,
      healthStatus: input.healthStatus,
      createdAt: new Date().toISOString(),
    };
    this.assets.set(record.id, record);
    return record;
  }

  listAssets(tenantId: string, outletId?: string): AssetRecord[] {
    return Array.from(this.assets.values()).filter(
      (a) => a.tenantId === tenantId && (!outletId || a.outletId === outletId)
    );
  }

  renderQrStickerSvg(asset: AssetRecord, outletName: string): string {
    const safeName = asset.name.replace(/[<>&"]/g, "");
    const safeOutlet = outletName.replace(/[<>&"]/g, "");
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="140" viewBox="0 0 320 140">`,
      `<rect width="320" height="140" fill="#FFFFFF" stroke="#112221" stroke-width="2" rx="8"/>`,
      `<rect x="14" y="14" width="92" height="92" fill="#112221" rx="4"/>`,
      `<text x="60" y="65" fill="#FFFFFF" font-family="monospace" font-size="11" text-anchor="middle">QR OPAQUE</text>`,
      `<text x="120" y="34" fill="#1C2421" font-family="sans-serif" font-size="13" font-weight="700">${safeName}</text>`,
      `<text x="120" y="54" fill="#52605C" font-family="sans-serif" font-size="11">${safeOutlet} · ${asset.category}</text>`,
      `<text x="120" y="84" fill="#5C6B66" font-family="monospace" font-size="10">${asset.qrToken}</text>`,
      `<text x="14" y="124" fill="#5C6B66" font-family="sans-serif" font-size="10">Nata Raksa Technical Partner — Scan untuk Lapor</text>`,
      `</svg>`,
    ].join("");
  }

  createAuditFinding(tenantId: string, input: CreateAuditFindingInput): AuditFindingRecord {
    this.tenantsService.getOutlet(tenantId, input.outletId);
    const asset = this.assets.get(input.assetId);
    if (!asset || asset.tenantId !== tenantId || asset.outletId !== input.outletId) {
      throw new NotFoundException("Aset tidak ditemukan pada outlet ini");
    }

    const finding: AuditFindingRecord = {
      id: crypto.randomUUID(),
      tenantId,
      outletId: input.outletId,
      assetId: input.assetId,
      severity: input.severity,
      description: input.description,
      photoObjectKey: input.photoObjectKey,
      afterPhotoObjectKey: null,
      verifiedByPicId: null,
      rabEstimateIdr: input.rabEstimateIdr,
      status: "OPEN",
      createdAt: new Date().toISOString(),
      closedAt: null,
    };
    this.findings.set(finding.id, finding);

    // Elevate asset health status to worst open severity
    if (input.severity === "RED" || (input.severity === "YELLOW" && asset.healthStatus === "GREEN")) {
      this.assets.set(asset.id, { ...asset, healthStatus: input.severity });
    }
    if (input.severity === "RED") {
      this.tenantsService.updateOutletState(tenantId, input.outletId, { status: "REMEDIATION" });
    }

    return finding;
  }

  listFindings(tenantId: string, outletId?: string): AuditFindingRecord[] {
    return Array.from(this.findings.values()).filter(
      (f) => f.tenantId === tenantId && (!outletId || f.outletId === outletId)
    );
  }

  closeAuditFinding(
    tenantId: string,
    findingId: string,
    input: CloseAuditFindingInput
  ): AuditFindingRecord {
    const finding = this.findings.get(findingId);
    if (!finding || finding.tenantId !== tenantId) {
      throw new NotFoundException("Temuan audit tidak ditemukan");
    }
    if (finding.status === "VERIFIED_CLOSED") {
      return finding;
    }

    const closed: AuditFindingRecord = {
      ...finding,
      afterPhotoObjectKey: input.afterPhotoObjectKey,
      verifiedByPicId: input.verifiedByPicId,
      status: "VERIFIED_CLOSED",
      closedAt: new Date().toISOString(),
    };
    this.findings.set(findingId, closed);

    // Recompute asset health based on remaining open findings
    const asset = this.assets.get(finding.assetId);
    if (asset) {
      const openForAsset = this.listFindings(tenantId, finding.outletId).filter(
        (f) => f.assetId === asset.id && f.status === "OPEN"
      );
      const nextHealth = openForAsset.some((f) => f.severity === "RED")
        ? "RED"
        : openForAsset.some((f) => f.severity === "YELLOW")
          ? "YELLOW"
          : "GREEN";
      this.assets.set(asset.id, { ...asset, healthStatus: nextHealth });
    }

    return closed;
  }

  signBast(tenantId: string, outletId: string, input: SignBastInput, actorId: string): OutletRecord {
    const updated = this.tenantsService.updateOutletState(tenantId, outletId, {
      bastDocumentKey: input.bastDocumentKey,
    });
    this.auditTrail.push({
      id: crypto.randomUUID(),
      tenantId,
      outletId,
      actorId,
      action: "BAST_SIGNED",
      metadata: {
        signerName: input.signerName,
        signerRole: input.signerRole,
        bastDocumentKey: input.bastDocumentKey,
      },
      timestamp: new Date().toISOString(),
    });
    return updated;
  }

  getOutletHealthReport(tenantId: string, outletId: string): OutletHealthReport {
    const outlet = this.tenantsService.getOutlet(tenantId, outletId);
    const outletAssets = this.listAssets(tenantId, outletId);
    const outletFindings = this.listFindings(tenantId, outletId);

    const redOpen = outletFindings.filter(
      (f) => f.severity === "RED" && f.status === "OPEN"
    ).length;
    const yellowOpen = outletFindings.filter(
      (f) => f.severity === "YELLOW" && f.status === "OPEN"
    ).length;
    const greenCount = outletAssets.filter((a) => a.healthStatus === "GREEN").length;
    const totalRemediationEstimateIdr = outletFindings
      .filter((f) => f.status === "OPEN")
      .reduce((sum, f) => sum + f.rabEstimateIdr, 0);

    const bastSigned = Boolean(outlet.bastDocumentKey);
    const canActivateRetainer = redOpen === 0 && bastSigned;
    const blockReason =
      redOpen > 0
        ? `Masih terdapat ${redOpen} temuan MERAH terbuka yang wajib diselesaikan.`
        : !bastSigned
          ? "Dokumen BAST Kondisi Normal belum ditandatangani."
          : null;

    return {
      outletId,
      totalAssets: outletAssets.length,
      redOpen,
      yellowOpen,
      greenCount,
      totalRemediationEstimateIdr,
      bastSigned,
      bastDocumentKey: outlet.bastDocumentKey,
      canActivateRetainer,
      blockReason,
    };
  }

  /**
   * Activation Gate (PRD Bab 2.1 #2 & Bab 4.1):
   * Rejects HTTP 422 if redOpen > 0 or BAST is unsigned.
   */
  activateOutlet(tenantId: string, outletId: string, actorId: string): OutletRecord {
    const report = this.getOutletHealthReport(tenantId, outletId);
    if (!report.canActivateRetainer) {
      throw new UnprocessableEntityException({
        code: "ACTIVATION_GATE_BLOCKED",
        message: report.blockReason ?? "Syarat aktivasi belum terpenuhi",
        redOpen: report.redOpen,
        bastSigned: report.bastSigned,
      });
    }

    const activatedAt = new Date().toISOString();
    const updated = this.tenantsService.updateOutletState(tenantId, outletId, {
      status: "ACTIVE_RETAINER",
      activatedAt,
    });

    this.auditTrail.push({
      id: crypto.randomUUID(),
      tenantId,
      outletId,
      actorId,
      action: "OUTLET_ACTIVATED",
      metadata: { redOpen: 0, bastSigned: true },
      timestamp: activatedAt,
    });

    return updated;
  }

  getAuditTrail(tenantId: string, outletId: string): ActivationAuditEntry[] {
    return this.auditTrail.filter((e) => e.tenantId === tenantId && e.outletId === outletId);
  }
}
