import { describe, expect, it } from "vitest";
import { UnprocessableEntityException } from "@nestjs/common";
import { BAKMI_AKIU_OUTLETS, BAKMI_AKIU_TENANT_ID } from "../db/seed-bakmi-akiu.js";
import { TenantsService } from "../tenants/tenants.service.js";
import { OnboardingService } from "./onboarding.service.js";

describe("Onboarding & Activation Gate (T2.1-T2.3, T2.6)", () => {
  const outletId = BAKMI_AKIU_OUTLETS[0]!.id; // Bakmi Akiu Renon
  const picId = "30000000-0000-4000-8000-000000000002";

  it("generates opaque non-sequential QR tokens (>= 128-bit entropy) and printable SVG labels", () => {
    const tenants = new TenantsService();
    const svc = new OnboardingService(tenants);

    const a1 = svc.registerAsset(BAKMI_AKIU_TENANT_ID, {
      outletId,
      category: "PLUMBING",
      name: "Grease Trap Dapur Utama",
      healthStatus: "GREEN",
    });
    const a2 = svc.registerAsset(BAKMI_AKIU_TENANT_ID, {
      outletId,
      category: "HVAC",
      name: "Exhaust Hood 2PK",
      healthStatus: "GREEN",
    });

    expect(a1.qrToken.startsWith("nr_")).toBe(true);
    expect(a1.qrToken.length).toBeGreaterThanOrEqual(24);
    expect(a1.qrToken).not.toBe(a2.qrToken);

    const svg = svc.renderQrStickerSvg(a1, "Bakmi Akiu Renon");
    expect(svg).toContain("<svg");
    expect(svg).toContain(a1.qrToken);
  });

  it("blocks activation (422) while 1 RED finding is open or BAST is unsigned, then activates cleanly", () => {
    const tenants = new TenantsService();
    const svc = new OnboardingService(tenants);

    const asset = svc.registerAsset(BAKMI_AKIU_TENANT_ID, {
      outletId,
      category: "ELECTRICAL",
      name: "Panel MCB 3-Phase Dapur",
      healthStatus: "GREEN",
    });

    const redFinding = svc.createAuditFinding(BAKMI_AKIU_TENANT_ID, {
      outletId,
      assetId: asset.id,
      severity: "RED",
      description: "Kabel netral panel utama hangus dan berisiko korsleting",
      photoObjectKey: `${BAKMI_AKIU_TENANT_ID}/audit/before-mcb.jpg`,
      rabEstimateIdr: 1_250_000,
    });

    // Outlet transitions to REMEDIATION and cannot activate while RED is open
    expect(tenants.getOutlet(BAKMI_AKIU_TENANT_ID, outletId).status).toBe("REMEDIATION");
    expect(svc.getOutletHealthReport(BAKMI_AKIU_TENANT_ID, outletId).redOpen).toBe(1);
    expect(() => svc.activateOutlet(BAKMI_AKIU_TENANT_ID, outletId, picId)).toThrow(
      UnprocessableEntityException
    );

    // Close RED finding with AFTER photo + PIC verification
    svc.closeAuditFinding(BAKMI_AKIU_TENANT_ID, redFinding.id, {
      afterPhotoObjectKey: `${BAKMI_AKIU_TENANT_ID}/audit/after-mcb.jpg`,
      verifiedByPicId: picId,
    });

    // Still blocked because BAST is not signed yet
    const reportBeforeBast = svc.getOutletHealthReport(BAKMI_AKIU_TENANT_ID, outletId);
    expect(reportBeforeBast.redOpen).toBe(0);
    expect(reportBeforeBast.bastSigned).toBe(false);
    expect(reportBeforeBast.canActivateRetainer).toBe(false);
    expect(() => svc.activateOutlet(BAKMI_AKIU_TENANT_ID, outletId, picId)).toThrow(
      UnprocessableEntityException
    );

    // Sign BAST and activate outlet to ACTIVE_RETAINER
    svc.signBast(
      BAKMI_AKIU_TENANT_ID,
      outletId,
      {
        bastDocumentKey: `${BAKMI_AKIU_TENANT_ID}/bast/renon-bast.pdf`,
        signerName: "Kepala Outlet Renon",
        signerRole: "OUTLET_MANAGER",
      },
      "30000000-0000-4000-8000-000000000006"
    );

    const activated = svc.activateOutlet(BAKMI_AKIU_TENANT_ID, outletId, picId);
    expect(activated.status).toBe("ACTIVE_RETAINER");
    expect(activated.activatedAt).not.toBeNull();
    expect(svc.getAuditTrail(BAKMI_AKIU_TENANT_ID, outletId)).toHaveLength(2);
  });
});
