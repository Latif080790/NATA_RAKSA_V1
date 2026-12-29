import { describe, expect, it } from "vitest";
import { BAKMI_AKIU_TENANT_ID } from "../db/seed-bakmi-akiu.js";
import { TenantsService } from "./tenants.service.js";

describe("TenantsService versioned contracts & outlets (T1.6)", () => {
  it("loads Bakmi Akiu baseline with 8 outlets and filters by Bali zone", () => {
    const svc = new TenantsService();
    const tenant = svc.getTenant(BAKMI_AKIU_TENANT_ID);
    expect(tenant.name).toBe("Bakmi Akiu");
    expect(svc.listOutlets(BAKMI_AKIU_TENANT_ID)).toHaveLength(8);
    expect(svc.listOutlets(BAKMI_AKIU_TENANT_ID, "DENPASAR")).toHaveLength(2);
    expect(svc.listOutlets(BAKMI_AKIU_TENANT_ID, "GIANYAR")).toHaveLength(2);
  });

  it("increments contract version with audit log and produces immutable snapshots", () => {
    const svc = new TenantsService();
    const beforeSnapshot = svc.getContractSnapshot(BAKMI_AKIU_TENANT_ID);
    expect(beforeSnapshot.contractVersion).toBe(1);
    expect(beforeSnapshot.approvalThresholdIdr).toBe(1_500_000);

    const { tenant, audit } = svc.updateContract(
      BAKMI_AKIU_TENANT_ID,
      {
        contractConfig: {
          retainerPerOutletIdr: 2_750_000,
          auditFeePerOutletIdr: 1_000_000,
          depositInitialIdr: 25_000_000,
          depositAlertPct: 20,
          approvalThresholdIdr: 1_500_000,
          feePct: 20,
          taxPct: 11,
        },
        reason: "Penyesuaian PPN 11% periode kontrak 2027",
      },
      "30000000-0000-4000-8000-000000000001"
    );

    expect(tenant.contractConfig.version).toBe(2);
    expect(audit.previousVersion).toBe(1);
    expect(audit.newVersion).toBe(2);
    expect(svc.getContractAuditLog(BAKMI_AKIU_TENANT_ID)).toHaveLength(1);
    // Earlier snapshot remains untouched
    expect(beforeSnapshot.contractVersion).toBe(1);
    expect(beforeSnapshot.taxPct).toBe(0);
  });
});
