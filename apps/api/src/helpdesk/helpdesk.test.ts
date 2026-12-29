import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  BadRequestException,
  ConflictException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { calculateWitaSlaTargets, isWithinWarrantyRetention } from "@nata-raksa/shared";
import { BAKMI_AKIU_OUTLETS, BAKMI_AKIU_TENANT_ID } from "../db/seed-bakmi-akiu.js";
import { OnboardingService } from "../onboarding/onboarding.service.js";
import { TenantsService } from "../tenants/tenants.service.js";
import { HelpdeskService } from "./helpdesk.service.js";

describe("Helpdesk, Deterministic WITA SLA, Clock Stop & Warranty 30/90 (T4.1-T4.7)", () => {
  const denpasarOutlet = BAKMI_AKIU_OUTLETS[0]!; // DENPASAR
  const gianyarOutlet = BAKMI_AKIU_OUTLETS[6]!;  // GIANYAR
  const picId = "30000000-0000-4000-8000-000000000002";
  const techId = "30000000-0000-4000-8000-000000000003";

  function setupHarness() {
    const tenants = new TenantsService();
    const onboarding = new OnboardingService(tenants);
    const helpdesk = new HelpdeskService(tenants, onboarding);
    tenants.updateOutletState(BAKMI_AKIU_TENANT_ID, denpasarOutlet.id, {
      status: "ACTIVE_RETAINER",
      activatedAt: "2026-12-20T08:00:00+08:00",
      bastDocumentKey: "bast-dps.pdf",
    });
    tenants.updateOutletState(BAKMI_AKIU_TENANT_ID, gianyarOutlet.id, {
      status: "ACTIVE_RETAINER",
      activatedAt: "2026-12-20T08:00:00+08:00",
      bastDocumentKey: "bast-gyr.pdf",
    });
    return { tenants, onboarding, helpdesk };
  }

  it("computes deterministic WITA SLA targets per zone & priority (skipping weekends for P3)", () => {
    // Thursday 2027-01-07 10:00:00 WITA (02:00:00 UTC)
    const thuMorning = new Date("2027-01-07T02:00:00.000Z");

    const p1Dps = calculateWitaSlaTargets("DENPASAR", "P1", thuMorning);
    expect(p1Dps.responseHours).toBe(4);
    expect(p1Dps.responseDueAt).toBe("2027-01-07T06:00:00.000Z");

    const p1Gyr = calculateWitaSlaTargets("GIANYAR", "P1", thuMorning);
    expect(p1Gyr.responseHours).toBe(5);
    expect(p1Gyr.responseDueAt).toBe("2027-01-07T07:00:00.000Z");

    const p2 = calculateWitaSlaTargets("BADUNG_SEL", "P2", thuMorning);
    expect(p2.responseHours).toBe(4);
    expect(p2.resolutionDueAt).toBe("2027-01-09T02:00:00.000Z"); // +48h

    // P3: 5 business days from Thu Jan 7 -> skips Sat/Sun -> Thu Jan 14
    const p3 = calculateWitaSlaTargets("DENPASAR", "P3", thuMorning);
    expect(p3.responseHours).toBe(24);
    expect(p3.resolutionDueAt).toBe("2027-01-14T02:00:00.000Z");
  });

  it("blocks reporting on non-ACTIVE_RETAINER outlets and enforces idempotency + QR lookup", () => {
    const { onboarding, helpdesk } = setupHarness();
    const inactiveOutlet = BAKMI_AKIU_OUTLETS[1]!; // Still AUDIT

    expect(() =>
      helpdesk.createTicket(BAKMI_AKIU_TENANT_ID, {
        clientOperationId: crypto.randomUUID(),
        outletId: inactiveOutlet.id,
        priority: "P2",
        title: "AC bocor",
        description: "Air menetes di area kasir",
        allowAuditOverride: false,
      })
    ).toThrow(UnprocessableEntityException);

    const asset = onboarding.registerAsset(BAKMI_AKIU_TENANT_ID, {
      outletId: denpasarOutlet.id,
      category: "HVAC",
      name: "AC Cassette Ruang Makan",
      healthStatus: "GREEN",
    });

    const opId = crypto.randomUUID();
    const created = helpdesk.createTicket(BAKMI_AKIU_TENANT_ID, {
      clientOperationId: opId,
      qrToken: asset.qrToken,
      priority: "P1",
      title: "AC mati total saat jam makan siang",
      description: "Unit indoor tidak menyala sama sekali",
      allowAuditOverride: false,
    });
    expect(created.idempotentReplay).toBe(false);
    expect(created.ticket.assetId).toBe(asset.id);
    expect(created.ticket.rulesSnapshot.approvalThresholdIdr).toBe(1_500_000);

    const replay = helpdesk.createTicket(BAKMI_AKIU_TENANT_ID, {
      clientOperationId: opId,
      qrToken: asset.qrToken,
      priority: "P1",
      title: "AC mati total saat jam makan siang",
      description: "Unit indoor tidak menyala sama sekali",
      allowAuditOverride: false,
    });
    expect(replay.idempotentReplay).toBe(true);
    expect(replay.ticket.id).toBe(created.ticket.id);
  });

  it("enforces Clock Stop PENDING_APPROVAL, anti-backdate, anti-overlap, and exact SLA extension", () => {
    const { helpdesk } = setupHarness();
    const t0 = new Date("2027-01-07T02:00:00.000Z");
    const { ticket } = helpdesk.createTicket(
      BAKMI_AKIU_TENANT_ID,
      {
        clientOperationId: crypto.randomUUID(),
        outletId: denpasarOutlet.id,
        priority: "P2",
        title: "Exhaust dapur berisik",
        description: "Getaran keras pada ducting",
        allowAuditOverride: false,
      },
      t0
    );

    const originalDueMs = new Date(ticket.slaDueAt).getTime();

    // Anti-backdate: 20 minutes before now is rejected
    const t1 = new Date("2027-01-07T03:00:00.000Z");
    expect(() =>
      helpdesk.requestClockStop(
        BAKMI_AKIU_TENANT_ID,
        ticket.id,
        {
          reason: "PARTS_INDENT",
          startedAt: "2027-01-07T02:30:00.000Z",
          notes: "Coba backdate 30 menit",
        },
        techId,
        t1
      )
    ).toThrow(BadRequestException);

    // Valid technician request starts as PENDING_APPROVAL (ticket NOT paused yet)
    const cs = helpdesk.requestClockStop(
      BAKMI_AKIU_TENANT_ID,
      ticket.id,
      {
        reason: "PARTS_INDENT",
        startedAt: t1.toISOString(),
        notes: "Menunggu fan belt khusus dari supplier",
      },
      techId,
      t1
    );
    expect(cs.approvalStatus).toBe("PENDING_APPROVAL");
    expect(helpdesk.getTicket(BAKMI_AKIU_TENANT_ID, ticket.id).status).toBe("OPEN");

    // Anti-overlap: second request while first is active -> 409 Conflict
    expect(() =>
      helpdesk.requestClockStop(
        BAKMI_AKIU_TENANT_ID,
        ticket.id,
        {
          reason: "ACCESS_PENDING",
          startedAt: t1.toISOString(),
          notes: "Double clock stop",
        },
        techId,
        t1
      )
    ).toThrow(ConflictException);

    // PIC approves -> status becomes CLOCK_STOPPED; ending after 2 hours extends SLA by 7200s
    helpdesk.reviewClockStop(BAKMI_AKIU_TENANT_ID, cs.id, { decision: "APPROVED" }, picId);
    expect(helpdesk.getTicket(BAKMI_AKIU_TENANT_ID, ticket.id).status).toBe("CLOCK_STOPPED");

    const t2 = new Date("2027-01-07T05:00:00.000Z"); // +2 hours
    const ended = helpdesk.endClockStop(BAKMI_AKIU_TENANT_ID, cs.id, t2);
    expect(ended.ticket.slaPausedSeconds).toBe(7200);
    expect(new Date(ended.ticket.slaDueAt).getTime()).toBe(originalDueMs + 7200 * 1000);
  });

  it("enforces exact 30/31-day & 90/91-day warranty boundaries and Rp0 client charge on claim", () => {
    // Pure boundary checks
    expect(isWithinWarrantyRetention("2027-01-01T00:00:00Z", "2027-01-31T00:00:00Z", 30)).toBe(true);
    expect(isWithinWarrantyRetention("2027-01-01T00:00:00Z", "2027-02-01T00:00:01Z", 30)).toBe(false);
    expect(isWithinWarrantyRetention("2027-01-01T00:00:00Z", "2027-04-01T00:00:00Z", 90)).toBe(true);
    expect(isWithinWarrantyRetention("2027-01-01T00:00:00Z", "2027-04-02T00:00:01Z", 90)).toBe(false);

    const { onboarding, helpdesk } = setupHarness();
    const asset = onboarding.registerAsset(BAKMI_AKIU_TENANT_ID, {
      outletId: denpasarOutlet.id,
      category: "PLUMBING",
      name: "Pompa Air Booster",
      healthStatus: "GREEN",
    });

    const first = helpdesk.createTicket(
      BAKMI_AKIU_TENANT_ID,
      {
        clientOperationId: crypto.randomUUID(),
        assetId: asset.id,
        outletId: denpasarOutlet.id,
        priority: "P2",
        title: "Seal pompa bocor",
        description: "Rembesan di rumah pompa",
        allowAuditOverride: false,
      },
      new Date("2027-01-01T02:00:00Z")
    );
    helpdesk.completeTicket(
      BAKMI_AKIU_TENANT_ID,
      first.ticket.id,
      30,
      new Date("2027-01-02T02:00:00Z")
    );

    // Day 20 after completion -> automatically flagged WARRANTY_CANDIDATE
    const second = helpdesk.createTicket(
      BAKMI_AKIU_TENANT_ID,
      {
        clientOperationId: crypto.randomUUID(),
        assetId: asset.id,
        outletId: denpasarOutlet.id,
        priority: "P2",
        title: "Seal pompa bocor lagi",
        description: "Masalah berulang pada seal yang sama",
        allowAuditOverride: false,
      },
      new Date("2027-01-22T02:00:00Z")
    );
    expect(second.ticket.status).toBe("WARRANTY_CANDIDATE");
    expect(second.ticket.warrantySourceWoId).toBe(first.ticket.id);

    // PIC validates warranty -> WARRANTY_CLAIM with Rp0 charge
    const claimed = helpdesk.validateWarrantyClaim(BAKMI_AKIU_TENANT_ID, second.ticket.id, {
      approved: true,
      notes: "Terkonfirmasi klaim garansi retensi 30 hari",
    });
    expect(claimed.status).toBe("WARRANTY_CLAIM");
    expect(claimed.clientChargeIdr).toBe(0);
  });
});
