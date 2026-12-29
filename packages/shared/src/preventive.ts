import { z } from "zod";
import { BaliZoneSchema, PrioritySchema } from "./enums.js";

export const PmStatusSchema = z.enum([
  "SCHEDULED",
  "ASSIGNED",
  "IN_PROGRESS",
  "COMPLETED",
  "OVERDUE",
  "CANCELLED",
]);

export type PmStatus = z.infer<typeof PmStatusSchema>;

export const YearMonthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Format bulan wajib YYYY-MM");

export const ZONE_TO_PM_WEEK: Record<z.infer<typeof BaliZoneSchema>, 1 | 2 | 3> = {
  DENPASAR: 1,
  BADUNG_SEL: 2,
  BADUNG_UT: 2,
  GIANYAR: 3,
};

export const RETAINER_MAX_DURATION_MINUTES = 180; // Strictly < 3 hours without sparepart

export const GeneratePmScheduleSchema = z.object({
  yearMonth: YearMonthSchema,
});

export type GeneratePmScheduleInput = z.infer<typeof GeneratePmScheduleSchema>;

export const AssignPmTechnicianSchema = z.object({
  technicianId: z.string().uuid(),
  reason: z.string().trim().min(3).max(240).optional(),
});

export type AssignPmTechnicianInput = z.infer<typeof AssignPmTechnicianSchema>;

export const ReschedulePmSchema = z.object({
  newScheduledDateWita: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal wajib YYYY-MM-DD"),
  reason: z.string().trim().min(5).max(300),
});

export type ReschedulePmInput = z.infer<typeof ReschedulePmSchema>;

export const PmChecklistItemSchema = z.object({
  area: z.enum(["PLUMBING", "HVAC", "ELECTRICAL", "CIVIL"]),
  label: z.string().trim().min(2).max(160),
  passed: z.boolean(),
  notes: z.string().trim().max(300).optional(),
});

export const SubmitPmChecklistSchema = z.object({
  clientOperationId: z.string().uuid(),
  durationMinutes: z.number().int().min(1).max(1440),
  requiresSparepart: z.boolean(),
  items: z.array(PmChecklistItemSchema).min(1),
  correctiveSummary: z.string().trim().max(500).optional(),
  correctivePriority: PrioritySchema.default("P2"),
  assetId: z.string().uuid().optional(),
});

export type SubmitPmChecklistInput = z.infer<typeof SubmitPmChecklistSchema>;

export interface PmWorkOrderRecord {
  id: string;
  tenantId: string;
  outletId: string;
  outletName: string;
  zone: z.infer<typeof BaliZoneSchema>;
  yearMonth: string;
  weekOfMonth: 1 | 2 | 3 | 4;
  scheduledDateWita: string;
  scheduleKey: string;
  assignedTechnicianId: string | null;
  status: PmStatus;
  durationMinutes: number | null;
  requiresSparepart: boolean;
  spawnedCorrectiveWoId: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface CorrectiveEscalationRecord {
  id: string;
  tenantId: string;
  outletId: string;
  assetId: string | null;
  parentWorkOrderId: string;
  type: "CORRECTIVE";
  priority: z.infer<typeof PrioritySchema>;
  reason: string;
  clientOperationId: string;
  createdAt: string;
}

export interface ZoneComplianceMetric {
  zone: z.infer<typeof BaliZoneSchema>;
  weekOfMonth: 1 | 2 | 3;
  totalScheduled: number;
  completed: number;
  inProgress: number;
  overdue: number;
  compliancePct: number | null;
}

/**
 * Pure domain predicate: Retainer PM covers work strictly < 180 minutes with no spareparts (PRD Bab 2.1 #3).
 */
export function isWithinRetainerScope(durationMinutes: number, requiresSparepart: boolean): boolean {
  return durationMinutes < RETAINER_MAX_DURATION_MINUTES && !requiresSparepart;
}

/**
 * Computes deterministic WITA calendar date (YYYY-MM-DD) for a zone's target week in YYYY-MM.
 */
export function computeScheduledDateWita(yearMonth: string, weekOfMonth: 1 | 2 | 3 | 4): string {
  const validMonth = YearMonthSchema.parse(yearMonth);
  const [yearStr, monthStr] = validMonth.split("-");
  const dayByWeek: Record<1 | 2 | 3 | 4, number> = {
    1: 3,  // Minggu 1 (Denpasar)
    2: 10, // Minggu 2 (Badung Sel/Ut)
    3: 17, // Minggu 3 (Gianyar)
    4: 24, // Minggu 4 (Follow-up & Report)
  };
  const day = String(dayByWeek[weekOfMonth]).padStart(2, "0");
  return `${yearStr}-${monthStr}-${day}`;
}
