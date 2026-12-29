import { z } from "zod";
import {
  FINANCIAL_VISIBLE_ROLES,
  UserRoleSchema,
  type UserRole,
} from "./enums.js";

export * from "./enums.js";

export const APP_TIMEZONE = "Asia/Makassar" as const;
export const APPROVAL_THRESHOLD_IDR = 1_500_000n;
export const DEFAULT_FEE_PCT = 20;
export const DEFAULT_DEPOSIT_ALERT_PCT = 20;
export const MAGIC_LINK_TTL_HOURS = 6;
export const WARRANTY_MINOR_DAYS = 30;
export const WARRANTY_INSTALL_DAYS = 90;

export const LoginRequestSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
});

export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const AuthUserSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  email: z.string().email(),
  fullName: z.string().min(1),
  role: UserRoleSchema,
  outletId: z.string().uuid().nullable(),
});

export type AuthUser = z.infer<typeof AuthUserSchema>;

export const TenantContextSchema = z.object({
  tenantId: z.string().uuid(),
  userId: z.string().uuid(),
  role: UserRoleSchema,
});

export type TenantContext = z.infer<typeof TenantContextSchema>;

/**
 * Format integer IDR amount without floating-point rounding drift.
 */
export function formatIdr(amountIdr: bigint | number): string {
  const value = typeof amountIdr === "bigint" ? amountIdr : BigInt(Math.trunc(amountIdr));
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negative ? "-" : ""}Rp${formatted}`;
}

export function canViewFinancials(role: UserRole): boolean {
  return (FINANCIAL_VISIBLE_ROLES as readonly string[]).includes(role);
}

export * from "./tenants.js";
export * from "./onboarding.js";
export * from "./preventive.js";
export * from "./helpdesk.js";
export * from "./finance.js";
export * from "./field.js";
export * from "./reporting.js";

