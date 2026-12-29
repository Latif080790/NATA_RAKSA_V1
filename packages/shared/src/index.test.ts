import { describe, expect, it } from "vitest";
import {
  APPROVAL_THRESHOLD_IDR,
  canViewFinancials,
  formatIdr,
  LoginRequestSchema,
  UserRoleSchema,
} from "./index.js";

describe("@nata-raksa/shared domain contracts", () => {
  it("enforces all 6 RBAC roles and hides financials from field/outlet roles", () => {
    expect(UserRoleSchema.options).toHaveLength(6);
    expect(canViewFinancials("OWNER_ADMIN")).toBe(true);
    expect(canViewFinancials("FINANCE")).toBe(true);
    expect(canViewFinancials("CLIENT_HQ")).toBe(true);
    expect(canViewFinancials("TECHNICAL_PIC")).toBe(true);
    expect(canViewFinancials("TECHNICIAN")).toBe(false);
    expect(canViewFinancials("OUTLET_MANAGER")).toBe(false);
  });

  it("formats integer IDR amounts accurately with bigint", () => {
    expect(formatIdr(APPROVAL_THRESHOLD_IDR)).toBe("Rp1.500.000");
    expect(formatIdr(20_000_000n)).toBe("Rp20.000.000");
    expect(formatIdr(0n)).toBe("Rp0");
  });

  it("validates login payload via Zod", () => {
    expect(
      LoginRequestSchema.safeParse({ email: "pic@nataraksa.id", password: "password123" }).success
    ).toBe(true);
    expect(
      LoginRequestSchema.safeParse({ email: "invalid", password: "123" }).success
    ).toBe(false);
  });
});
