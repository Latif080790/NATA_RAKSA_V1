import { describe, expect, it } from "vitest";
import {
  BAKMI_AKIU_CONTRACT_BASELINE,
  BAKMI_AKIU_OUTLETS,
  PILOT_ROLE_FIXTURES,
} from "./seed-bakmi-akiu.js";

describe("Bakmi Akiu Pilot Seed Fixtures (T1.5)", () => {
  it("defines exactly 8 outlets covering all 4 Bali operational zones", () => {
    expect(BAKMI_AKIU_OUTLETS).toHaveLength(8);
    const zones = new Set(BAKMI_AKIU_OUTLETS.map((o) => o.zone));
    expect(zones).toEqual(new Set(["DENPASAR", "BADUNG_SEL", "BADUNG_UT", "GIANYAR"]));
  });

  it("defines all 6 RBAC roles and PRD baseline contract parameters", () => {
    const roles = new Set(PILOT_ROLE_FIXTURES.map((u) => u.role));
    expect(roles.size).toBe(6);
    expect(BAKMI_AKIU_CONTRACT_BASELINE.depositInitialIdr).toBe(20_000_000);
    expect(BAKMI_AKIU_CONTRACT_BASELINE.approvalThresholdIdr).toBe(1_500_000);
    expect(BAKMI_AKIU_CONTRACT_BASELINE.feePct).toBe(20);
    expect(BAKMI_AKIU_CONTRACT_BASELINE.depositAlertPct).toBe(20);
  });
});
