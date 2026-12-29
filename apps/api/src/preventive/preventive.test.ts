import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { BadRequestException, ConflictException } from "@nestjs/common";
import { BAKMI_AKIU_OUTLETS, BAKMI_AKIU_TENANT_ID } from "../db/seed-bakmi-akiu.js";
import { TenantsService } from "../tenants/tenants.service.js";
import { PreventiveService } from "./preventive.service.js";

describe("Preventive Maintenance Module (T3.1-T3.3, T3.5)", () => {
  const techId = "30000000-0000-4000-8000-000000000003";
  const picId = "30000000-0000-4000-8000-000000000002";

  function setupActiveOutlets(tenants: TenantsService, indices: number[]): void {
    for (const idx of indices) {
      const outlet = BAKMI_AKIU_OUTLETS[idx]!;
      tenants.updateOutletState(BAKMI_AKIU_TENANT_ID, outlet.id, {
        status: "ACTIVE_RETAINER",
        activatedAt: "2026-12-20T08:00:00+08:00",
        bastDocumentKey: `${BAKMI_AKIU_TENANT_ID}/bast/${outlet.id}.pdf`,
      });
    }
  }

  it("excludes AUDIT/REMEDIATION outlets, maps Bali zones to Weeks 1-3, and is strictly idempotent", () => {
    const tenants = new TenantsService();
    const svc = new PreventiveService(tenants);

    // Activate 1 outlet per zone (indices: 0=DENPASAR, 2=BADUNG_SEL, 4=BADUNG_UT, 6=GIANYAR)
    // Leave the other 4 outlets in AUDIT/REMEDIATION
    setupActiveOutlets(tenants, [0, 2, 4, 6]);
    tenants.updateOutletState(BAKMI_AKIU_TENANT_ID, BAKMI_AKIU_OUTLETS[1]!.id, {
      status: "REMEDIATION",
    });

    const firstRun = svc.generateMonthlySchedule(BAKMI_AKIU_TENANT_ID, "2027-01");
    expect(firstRun.created).toHaveLength(4);
    expect(firstRun.skippedAlreadyScheduled).toBe(0);
    expect(firstRun.skippedIneligible).toHaveLength(4);

    const byZone = new Map(firstRun.created.map((pm) => [pm.zone, pm]));
    expect(byZone.get("DENPASAR")?.weekOfMonth).toBe(1);
    expect(byZone.get("DENPASAR")?.scheduledDateWita).toBe("2027-01-03");
    expect(byZone.get("BADUNG_SEL")?.weekOfMonth).toBe(2);
    expect(byZone.get("BADUNG_UT")?.weekOfMonth).toBe(2);
    expect(byZone.get("GIANYAR")?.weekOfMonth).toBe(3);
    expect(byZone.get("GIANYAR")?.scheduledDateWita).toBe("2027-01-17");

    // Replay cron for same month -> 0 duplicates
    const secondRun = svc.generateMonthlySchedule(BAKMI_AKIU_TENANT_ID, "2027-01");
    expect(secondRun.created).toHaveLength(0);
    expect(secondRun.skippedAlreadyScheduled).toBe(4);
    expect(svc.listPmWorkOrders(BAKMI_AKIU_TENANT_ID, "2027-01")).toHaveLength(4);
  });

  it("keeps <180m no-sparepart work in Retainer and spawns linked CORRECTIVE WO when sparepart or >=180m", () => {
    const tenants = new TenantsService();
    const svc = new PreventiveService(tenants);
    setupActiveOutlets(tenants, [0, 2]);

    const { created } = svc.generateMonthlySchedule(BAKMI_AKIU_TENANT_ID, "2027-02");
    const pmRetainer = created[0]!;
    const pmEscalated = created[1]!;

    // Case 1: 120 min, no sparepart -> pure Retainer (0 corrective spawned)
    const r1 = svc.submitChecklist(
      BAKMI_AKIU_TENANT_ID,
      pmRetainer.id,
      {
        clientOperationId: crypto.randomUUID(),
        durationMinutes: 120,
        requiresSparepart: false,
        items: [{ area: "PLUMBING", label: "Pembersihan grease trap rutin", passed: true }],
        correctivePriority: "P2",
      },
      techId
    );
    expect(r1.withinRetainerScope).toBe(true);
    expect(r1.spawnedCorrective).toBeNull();
    expect(r1.pmWorkOrder.status).toBe("COMPLETED");

    // Case 2: Requires sparepart -> spawns separate CORRECTIVE WO with parentWorkOrderId
    const opId = crypto.randomUUID();
    const r2 = svc.submitChecklist(
      BAKMI_AKIU_TENANT_ID,
      pmEscalated.id,
      {
        clientOperationId: opId,
        durationMinutes: 90,
        requiresSparepart: true,
        items: [
          { area: "HVAC", label: "Bearing motor exhaust aus, perlu ganti", passed: false },
        ],
        correctivePriority: "P2",
      },
      techId
    );
    expect(r2.withinRetainerScope).toBe(false);
    expect(r2.spawnedCorrective).not.toBeNull();
    expect(r2.spawnedCorrective?.parentWorkOrderId).toBe(pmEscalated.id);
    expect(r2.spawnedCorrective?.type).toBe("CORRECTIVE");
    expect(r2.idempotentReplay).toBe(false);

    // Idempotent replay with same clientOperationId does not spawn duplicate corrective WO
    const replay = svc.submitChecklist(
      BAKMI_AKIU_TENANT_ID,
      pmEscalated.id,
      {
        clientOperationId: opId,
        durationMinutes: 90,
        requiresSparepart: true,
        items: [{ area: "HVAC", label: "Bearing motor exhaust aus", passed: false }],
        correctivePriority: "P2",
      },
      techId
    );
    expect(replay.idempotentReplay).toBe(true);
    expect(svc.listCorrectiveEscalations(BAKMI_AKIU_TENANT_ID)).toHaveLength(1);
  });

  it("enforces 1-technician assignment, calendar-validated reschedule audit, and per-zone compliance", () => {
    const tenants = new TenantsService();
    const svc = new PreventiveService(tenants);
    setupActiveOutlets(tenants, [0]); // Only Denpasar active

    const { created } = svc.generateMonthlySchedule(BAKMI_AKIU_TENANT_ID, "2027-03");
    const pm = created[0]!;

    const assigned = svc.assignTechnician(
      BAKMI_AKIU_TENANT_ID,
      pm.id,
      { technicianId: techId, reason: "Jadwal rutin Minggu 1" },
      picId
    );
    expect(assigned.assignedTechnicianId).toBe(techId);
    expect(assigned.status).toBe("ASSIGNED");

    // Reject impossible calendar date
    expect(() =>
      svc.reschedulePm(
        BAKMI_AKIU_TENANT_ID,
        pm.id,
        { newScheduledDateWita: "2027-02-31", reason: "Salah tanggal" },
        picId
      )
    ).toThrow(BadRequestException);

    // Valid reschedule logs audit entry
    const rescheduled = svc.reschedulePm(
      BAKMI_AKIU_TENANT_ID,
      pm.id,
      { newScheduledDateWita: "2027-03-05", reason: "Permintaan operasional outlet" },
      picId
    );
    expect(rescheduled.scheduledDateWita).toBe("2027-03-05");
    expect(svc.getAuditLog(BAKMI_AKIU_TENANT_ID, pm.id)).toHaveLength(2);

    // Complete PM -> cannot assign/reschedule after COMPLETED
    svc.submitChecklist(
      BAKMI_AKIU_TENANT_ID,
      pm.id,
      {
        clientOperationId: crypto.randomUUID(),
        durationMinutes: 179, // Boundary: strictly < 180 still Retainer
        requiresSparepart: false,
        items: [{ area: "ELECTRICAL", label: "Cek suhu panel MCB", passed: true }],
        correctivePriority: "P3",
      },
      techId
    );

    expect(() =>
      svc.assignTechnician(BAKMI_AKIU_TENANT_ID, pm.id, { technicianId: techId }, picId)
    ).toThrow(ConflictException);

    const compliance = svc.getZoneCompliance(BAKMI_AKIU_TENANT_ID, "2027-03");
    const denpasar = compliance.find((c) => c.zone === "DENPASAR");
    const gianyar = compliance.find((c) => c.zone === "GIANYAR");
    expect(denpasar?.compliancePct).toBe(100);
    expect(gianyar?.totalScheduled).toBe(0);
    expect(gianyar?.compliancePct).toBeNull(); // Zero NaN!
  });
});
