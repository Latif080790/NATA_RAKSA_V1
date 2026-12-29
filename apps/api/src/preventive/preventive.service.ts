import crypto from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  computeScheduledDateWita,
  isWithinRetainerScope,
  ZONE_TO_PM_WEEK,
  type AssignPmTechnicianInput,
  type BaliZone,
  type CorrectiveEscalationRecord,
  type PmWorkOrderRecord,
  type ReschedulePmInput,
  type SubmitPmChecklistInput,
  type ZoneComplianceMetric,
} from "@nata-raksa/shared";
import { TenantsService } from "../tenants/tenants.service.js";

export interface PmAuditEntry {
  id: string;
  tenantId: string;
  pmWorkOrderId: string;
  actorId: string;
  action: "TECHNICIAN_ASSIGNED" | "PM_RESCHEDULED" | "CORRECTIVE_ESCALATED";
  metadata: Record<string, string | number | boolean | null>;
  timestamp: string;
}

export interface GeneratePmScheduleResult {
  yearMonth: string;
  created: PmWorkOrderRecord[];
  skippedAlreadyScheduled: number;
  skippedIneligible: Array<{ outletId: string; outletName: string; status: string }>;
}

export interface SubmitPmChecklistResult {
  pmWorkOrder: PmWorkOrderRecord;
  withinRetainerScope: boolean;
  spawnedCorrective: CorrectiveEscalationRecord | null;
  idempotentReplay: boolean;
}

const ALL_BALI_ZONES: readonly BaliZone[] = [
  "DENPASAR",
  "BADUNG_SEL",
  "BADUNG_UT",
  "GIANYAR",
];

function isValidCalendarDate(ymd: string): boolean {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

@Injectable()
export class PreventiveService {
  private readonly pmOrders = new Map<string, PmWorkOrderRecord>();
  private readonly scheduleKeyIndex = new Map<string, string>();
  private readonly correctiveEscalations = new Map<string, CorrectiveEscalationRecord>();
  private readonly processedChecklistOps = new Map<string, SubmitPmChecklistResult>();
  private readonly auditLog: PmAuditEntry[] = [];

  constructor(private readonly tenantsService: TenantsService) {}

  /**
   * Idempotent monthly zone-based PM generator (T3.1).
   * Strictly includes ONLY ACTIVE_RETAINER outlets.
   */
  generateMonthlySchedule(tenantId: string, yearMonth: string): GeneratePmScheduleResult {
    const outlets = this.tenantsService.listOutlets(tenantId);
    const created: PmWorkOrderRecord[] = [];
    let skippedAlreadyScheduled = 0;
    const skippedIneligible: Array<{ outletId: string; outletName: string; status: string }> = [];

    for (const outlet of outlets) {
      if (outlet.status !== "ACTIVE_RETAINER") {
        skippedIneligible.push({
          outletId: outlet.id,
          outletName: outlet.name,
          status: outlet.status,
        });
        continue;
      }

      const scheduleKey = `${tenantId}:${outlet.id}:${yearMonth}`;
      if (this.scheduleKeyIndex.has(scheduleKey)) {
        skippedAlreadyScheduled += 1;
        continue;
      }

      const weekOfMonth = ZONE_TO_PM_WEEK[outlet.zone];
      const record: PmWorkOrderRecord = {
        id: crypto.randomUUID(),
        tenantId,
        outletId: outlet.id,
        outletName: outlet.name,
        zone: outlet.zone,
        yearMonth,
        weekOfMonth,
        scheduledDateWita: computeScheduledDateWita(yearMonth, weekOfMonth),
        scheduleKey,
        assignedTechnicianId: null,
        status: "SCHEDULED",
        durationMinutes: null,
        requiresSparepart: false,
        spawnedCorrectiveWoId: null,
        completedAt: null,
        createdAt: new Date().toISOString(),
      };

      this.pmOrders.set(record.id, record);
      this.scheduleKeyIndex.set(scheduleKey, record.id);
      created.push(record);
    }

    return {
      yearMonth,
      created,
      skippedAlreadyScheduled,
      skippedIneligible,
    };
  }

  listPmWorkOrders(tenantId: string, yearMonth?: string, zone?: BaliZone): PmWorkOrderRecord[] {
    return Array.from(this.pmOrders.values()).filter(
      (pm) =>
        pm.tenantId === tenantId &&
        (!yearMonth || pm.yearMonth === yearMonth) &&
        (!zone || pm.zone === zone)
    );
  }

  getPmWorkOrder(tenantId: string, pmId: string): PmWorkOrderRecord {
    const pm = this.pmOrders.get(pmId);
    if (!pm || pm.tenantId !== tenantId) {
      throw new NotFoundException("Jadwal PM tidak ditemukan");
    }
    return pm;
  }

  /**
   * Assigns exactly 1 active technician to a PM Work Order with audit trail (T3.3).
   */
  assignTechnician(
    tenantId: string,
    pmId: string,
    input: AssignPmTechnicianInput,
    actorId: string
  ): PmWorkOrderRecord {
    const current = this.getPmWorkOrder(tenantId, pmId);
    if (current.status === "COMPLETED" || current.status === "CANCELLED") {
      throw new ConflictException("Tidak dapat menugaskan teknisi pada PM yang sudah selesai/batal");
    }

    const updated: PmWorkOrderRecord = {
      ...current,
      assignedTechnicianId: input.technicianId,
      status: current.status === "SCHEDULED" ? "ASSIGNED" : current.status,
    };
    this.pmOrders.set(pmId, updated);

    this.auditLog.push({
      id: crypto.randomUUID(),
      tenantId,
      pmWorkOrderId: pmId,
      actorId,
      action: "TECHNICIAN_ASSIGNED",
      metadata: {
        previousTechnicianId: current.assignedTechnicianId,
        newTechnicianId: input.technicianId,
        reason: input.reason ?? null,
      },
      timestamp: new Date().toISOString(),
    });

    return updated;
  }

  /**
   * Reschedules a PM Work Order with calendar validation and immutable audit log (T3.3).
   */
  reschedulePm(
    tenantId: string,
    pmId: string,
    input: ReschedulePmInput,
    actorId: string
  ): PmWorkOrderRecord {
    const current = this.getPmWorkOrder(tenantId, pmId);
    if (current.status === "COMPLETED" || current.status === "CANCELLED") {
      throw new ConflictException("Tidak dapat menjadwal ulang PM yang sudah selesai/batal");
    }
    if (!isValidCalendarDate(input.newScheduledDateWita)) {
      throw new BadRequestException("Tanggal kalender tidak valid");
    }

    const updated: PmWorkOrderRecord = {
      ...current,
      scheduledDateWita: input.newScheduledDateWita,
    };
    this.pmOrders.set(pmId, updated);

    this.auditLog.push({
      id: crypto.randomUUID(),
      tenantId,
      pmWorkOrderId: pmId,
      actorId,
      action: "PM_RESCHEDULED",
      metadata: {
        previousDateWita: current.scheduledDateWita,
        newDateWita: input.newScheduledDateWita,
        reason: input.reason,
      },
      timestamp: new Date().toISOString(),
    });

    return updated;
  }

  /**
   * Submits PM checklist and enforces strict Retainer (< 3h, no sparepart) vs Corrective split (T3.2).
   * Idempotent by clientOperationId.
   */
  submitChecklist(
    tenantId: string,
    pmId: string,
    input: SubmitPmChecklistInput,
    actorId: string
  ): SubmitPmChecklistResult {
    const existingOp = this.processedChecklistOps.get(input.clientOperationId);
    if (existingOp && existingOp.pmWorkOrder.tenantId === tenantId) {
      return { ...existingOp, idempotentReplay: true };
    }

    const current = this.getPmWorkOrder(tenantId, pmId);
    if (current.status === "COMPLETED") {
      throw new ConflictException("Checklist PM sudah pernah diselesaikan");
    }

    const withinRetainer = isWithinRetainerScope(input.durationMinutes, input.requiresSparepart);
    let spawnedCorrective: CorrectiveEscalationRecord | null = null;

    if (!withinRetainer) {
      const failedLabels = input.items
        .filter((i) => !i.passed)
        .map((i) => `${i.area}: ${i.label}`)
        .join("; ");
      const escalationReason =
        input.correctiveSummary?.trim() ||
        failedLabels ||
        (input.requiresSparepart
          ? "Membutuhkan penggantian sparepart di luar cakupan retainer"
          : `Durasi pengerjaan ${input.durationMinutes} menit (>= 180 menit) di luar cakupan retainer`);

      spawnedCorrective = {
        id: crypto.randomUUID(),
        tenantId,
        outletId: current.outletId,
        assetId: input.assetId ?? null,
        parentWorkOrderId: current.id,
        type: "CORRECTIVE",
        priority: input.correctivePriority,
        reason: escalationReason,
        clientOperationId: input.clientOperationId,
        createdAt: new Date().toISOString(),
      };
      this.correctiveEscalations.set(spawnedCorrective.id, spawnedCorrective);

      this.auditLog.push({
        id: crypto.randomUUID(),
        tenantId,
        pmWorkOrderId: current.id,
        actorId,
        action: "CORRECTIVE_ESCALATED",
        metadata: {
          correctiveWoId: spawnedCorrective.id,
          durationMinutes: input.durationMinutes,
          requiresSparepart: input.requiresSparepart,
        },
        timestamp: spawnedCorrective.createdAt,
      });
    }

    const completed: PmWorkOrderRecord = {
      ...current,
      status: "COMPLETED",
      durationMinutes: input.durationMinutes,
      requiresSparepart: input.requiresSparepart,
      spawnedCorrectiveWoId: spawnedCorrective?.id ?? null,
      completedAt: new Date().toISOString(),
    };
    this.pmOrders.set(pmId, completed);

    const result: SubmitPmChecklistResult = {
      pmWorkOrder: completed,
      withinRetainerScope: withinRetainer,
      spawnedCorrective,
      idempotentReplay: false,
    };
    this.processedChecklistOps.set(input.clientOperationId, result);
    return result;
  }

  listCorrectiveEscalations(tenantId: string): CorrectiveEscalationRecord[] {
    return Array.from(this.correctiveEscalations.values()).filter((c) => c.tenantId === tenantId);
  }

  getZoneCompliance(tenantId: string, yearMonth: string): ZoneComplianceMetric[] {
    const orders = this.listPmWorkOrders(tenantId, yearMonth);
    return ALL_BALI_ZONES.map((zone) => {
      const zoneOrders = orders.filter((o) => o.zone === zone);
      const totalScheduled = zoneOrders.length;
      const completed = zoneOrders.filter((o) => o.status === "COMPLETED").length;
      const overdue = zoneOrders.filter((o) => o.status === "OVERDUE").length;
      const inProgress = zoneOrders.filter(
        (o) => o.status === "SCHEDULED" || o.status === "ASSIGNED" || o.status === "IN_PROGRESS"
      ).length;

      return {
        zone,
        weekOfMonth: ZONE_TO_PM_WEEK[zone],
        totalScheduled,
        completed,
        inProgress,
        overdue,
        compliancePct:
          totalScheduled === 0 ? null : Math.round((completed / totalScheduled) * 100),
      };
    });
  }

  getAuditLog(tenantId: string, pmId?: string): PmAuditEntry[] {
    return this.auditLog.filter(
      (a) => a.tenantId === tenantId && (!pmId || a.pmWorkOrderId === pmId)
    );
  }
}
