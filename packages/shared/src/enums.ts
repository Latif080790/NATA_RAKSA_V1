import { z } from "zod";

export const UserRoleSchema = z.enum([
  "OWNER_ADMIN",
  "TECHNICAL_PIC",
  "TECHNICIAN",
  "FINANCE",
  "CLIENT_HQ",
  "OUTLET_MANAGER",
]);

export type UserRole = z.infer<typeof UserRoleSchema>;

export const ALL_USER_ROLES: readonly UserRole[] = UserRoleSchema.options;

export const FINANCIAL_VISIBLE_ROLES: readonly UserRole[] = [
  "OWNER_ADMIN",
  "TECHNICAL_PIC",
  "FINANCE",
  "CLIENT_HQ",
] as const;

export const BaliZoneSchema = z.enum([
  "DENPASAR",
  "BADUNG_SEL",
  "BADUNG_UT",
  "GIANYAR",
]);

export type BaliZone = z.infer<typeof BaliZoneSchema>;

export const OutletStatusSchema = z.enum([
  "AUDIT",
  "REMEDIATION",
  "ACTIVE_RETAINER",
  "SUSPENDED",
]);

export type OutletStatus = z.infer<typeof OutletStatusSchema>;

export const HealthStatusSchema = z.enum(["RED", "YELLOW", "GREEN"]);
export type HealthStatus = z.infer<typeof HealthStatusSchema>;

export const PrioritySchema = z.enum(["P1", "P2", "P3"]);
export type Priority = z.infer<typeof PrioritySchema>;
