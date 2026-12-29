import { z } from "zod";
import { BaliZoneSchema, PrioritySchema } from "./enums.js";
import type { ContractSnapshot } from "./tenants.js";

export const ClockStopReasonSchema = z.enum([
  "AWAITING_APPROVAL",
  "PARTS_INDENT",
  "ACCESS_PENDING",
]);
export type ClockStopReason = z.infer<typeof ClockStopReasonSchema>;

export const ClockStopApprovalStatusSchema = z.enum([
  "PENDING_APPROVAL",
  "APPROVED",
  "REJECTED",
]);
export type ClockStopApprovalStatus = z.infer<typeof ClockStopApprovalStatusSchema>;

export const TicketStatusSchema = z.enum([
  "OPEN",
  "ASSIGNED",
  "IN_PROGRESS",
  "CLOCK_STOPPED",
  "PENDING_QC",
  "COMPLETED",
  "CANCELLED",
  "WARRANTY_CANDIDATE",
  "WARRANTY_CLAIM",
]);
export type TicketStatus = z.infer<typeof TicketStatusSchema>;

export const CreateHelpdeskTicketSchema = z.object({
  clientOperationId: z.string().uuid(),
  outletId: z.string().uuid().optional(),
  assetId: z.string().uuid().optional(),
  qrToken: z.string().trim().min(6).max(120).optional(),
  priority: PrioritySchema.default("P2"),
  title: z.string().trim().min(4).max(180),
  description: z.string().trim().min(5).max(1000),
  allowAuditOverride: z.boolean().default(false),
});
export type CreateHelpdeskTicketInput = z.infer<typeof CreateHelpdeskTicketSchema>;

export const TriageTicketSchema = z.object({
  priority: PrioritySchema,
  assignedTechnicianId: z.string().uuid(),
  nightWorkScheduled: z.boolean().default(false),
  nightWorkSlotWita: z.string().trim().max(40).optional(),
});
export type TriageTicketInput = z.infer<typeof TriageTicketSchema>;

export const RequestClockStopSchema = z.object({
  reason: z.enum(["PARTS_INDENT", "ACCESS_PENDING"]),
  startedAt: z.string().datetime({ offset: true }),
  notes: z.string().trim().min(5).max(300),
});
export type RequestClockStopInput = z.infer<typeof RequestClockStopSchema>;

export const ReviewClockStopSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  notes: z.string().trim().max(300).optional(),
});
export type ReviewClockStopInput = z.infer<typeof ReviewClockStopSchema>;

export const ValidateWarrantySchema = z.object({
  approved: z.boolean(),
  notes: z.string().trim().min(3).max(300),
});
export type ValidateWarrantyInput = z.infer<typeof ValidateWarrantySchema>;

export interface SlaTargets {
  responseHours: number;
  responseDueAt: string;
  resolutionDueAt: string;
}

export interface HelpdeskTicketRecord {
  id: string;
  ticketCode: string;
  tenantId: string;
  outletId: string;
  outletName: string;
  zone: z.infer<typeof BaliZoneSchema>;
  assetId: string | null;
  assignedTechnicianId: string | null;
  priority: z.infer<typeof PrioritySchema>;
  status: TicketStatus;
  title: string;
  description: string;
  nightWorkScheduled: boolean;
  nightWorkSlotWita: string | null;
  rulesSnapshot: ContractSnapshot;
  slaResponseDueAt: string;
  slaDueAt: string;
  slaPausedSeconds: number;
  warrantyDays: 30 | 90 | null;
  warrantySourceWoId: string | null;
  clientChargeIdr: number | null;
  completedAt: string | null;
  clientOperationId: string;
  createdAt: string;
}

export interface ClockStopRecord {
  id: string;
  tenantId: string;
  workOrderId: string;
  reason: ClockStopReason;
  approvalStatus: ClockStopApprovalStatus;
  requestedBy: string;
  approvedBy: string | null;
  notes: string;
  startedAt: string;
  endedAt: string | null;
  createdAt: string;
}

const WITA_OFFSET_MS = 8 * 60 * 60 * 1000; // Asia/Makassar (UTC+8, no DST)
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/**
 * Adds N business days (Mon-Fri) in WITA (UTC+8) deterministically.
 */
export function addWitaBusinessDays(baseUtc: Date, businessDays: number): Date {
  let cursorMs = baseUtc.getTime() + WITA_OFFSET_MS;
  let remaining = businessDays;

  while (remaining > 0) {
    cursorMs += DAY_MS;
    const dayOfWeek = new Date(cursorMs).getUTCDay(); // 0=Sun, 6=Sat in shifted WITA wall-clock
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      remaining -= 1;
    }
  }

  return new Date(cursorMs - WITA_OFFSET_MS);
}

/**
 * Deterministic WITA SLA calculator (PRD Bab 2.1 #3):
 * - P1 Emergency: response 4h (DENPASAR/BADUNG_SEL) or 5h (GIANYAR/BADUNG_UT); resolution same WITA day (or >= responseDueAt)
 * - P2 Urgent: response 4h; resolution 48h (night work)
 * - P3 Normal: response 24h; resolution 5 business days (WITA Mon-Fri)
 */
export function calculateWitaSlaTargets(
  zone: z.infer<typeof BaliZoneSchema>,
  priority: z.infer<typeof PrioritySchema>,
  createdAtUtc: Date
): SlaTargets {
  const createdMs = createdAtUtc.getTime();

  if (priority === "P1") {
    const responseHours = zone === "DENPASAR" || zone === "BADUNG_SEL" ? 4 : 5;
    const responseDueMs = createdMs + responseHours * HOUR_MS;

    // End of same WITA calendar day (23:59:59+08:00)
    const witaWall = new Date(createdMs + WITA_OFFSET_MS);
    const sameDayEndWitaUtcMs =
      Date.UTC(
        witaWall.getUTCFullYear(),
        witaWall.getUTCMonth(),
        witaWall.getUTCDate(),
        23,
        59,
        59
      ) - WITA_OFFSET_MS;

    const resolutionDueMs = Math.max(responseDueMs, sameDayEndWitaUtcMs);
    return {
      responseHours,
      responseDueAt: new Date(responseDueMs).toISOString(),
      resolutionDueAt: new Date(resolutionDueMs).toISOString(),
    };
  }

  if (priority === "P2") {
    return {
      responseHours: 4,
      responseDueAt: new Date(createdMs + 4 * HOUR_MS).toISOString(),
      resolutionDueAt: new Date(createdMs + 48 * HOUR_MS).toISOString(),
    };
  }

  // P3 Normal
  return {
    responseHours: 24,
    responseDueAt: new Date(createdMs + 24 * HOUR_MS).toISOString(),
    resolutionDueAt: addWitaBusinessDays(createdAtUtc, 5).toISOString(),
  };
}

/**
 * Pure warranty retention boundary check (PRD Bab 2.1 #6):
 * Returns true if elapsed days between completedAt and newTicketAt is <= warrantyDays (30 or 90).
 */
export function isWithinWarrantyRetention(
  completedAtIso: string,
  newTicketAtIso: string,
  warrantyDays: 30 | 90
): boolean {
  const completedMs = new Date(completedAtIso).getTime();
  const newMs = new Date(newTicketAtIso).getTime();
  if (Number.isNaN(completedMs) || Number.isNaN(newMs) || newMs < completedMs) {
    return false;
  }
  const elapsedMs = newMs - completedMs;
  return elapsedMs <= warrantyDays * DAY_MS;
}
