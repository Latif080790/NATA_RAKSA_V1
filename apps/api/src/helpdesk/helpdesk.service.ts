import crypto from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import {
  calculateWitaSlaTargets,
  isWithinWarrantyRetention,
  type ClockStopRecord,
  type CreateHelpdeskTicketInput,
  type HelpdeskTicketRecord,
  type RequestClockStopInput,
  type ReviewClockStopInput,
  type TriageTicketInput,
  type ValidateWarrantyInput,
} from "@nata-raksa/shared";
import { OnboardingService } from "../onboarding/onboarding.service.js";
import { TenantsService } from "../tenants/tenants.service.js";

const MAX_BACKDATE_TOLERANCE_MS = 5 * 60 * 1000; // 5 minutes anti-backdate guard

@Injectable()
export class HelpdeskService {
  private readonly tickets = new Map<string, HelpdeskTicketRecord>();
  private readonly operationIndex = new Map<string, string>();
  private readonly clockStops = new Map<string, ClockStopRecord>();
  private ticketSequence = 1000;

  constructor(
    private readonly tenantsService: TenantsService,
    private readonly onboardingService: OnboardingService
  ) {}

  createTicket(
    tenantId: string,
    input: CreateHelpdeskTicketInput,
    now = new Date()
  ): { ticket: HelpdeskTicketRecord; idempotentReplay: boolean } {
    const existingId = this.operationIndex.get(input.clientOperationId);
    if (existingId) {
      const existing = this.tickets.get(existingId);
      if (existing && existing.tenantId === tenantId) {
        return { ticket: existing, idempotentReplay: true };
      }
    }

    let outletId = input.outletId;
    let assetId = input.assetId ?? null;

    if (input.qrToken) {
      const asset = this.onboardingService
        .listAssets(tenantId)
        .find((a) => a.qrToken === input.qrToken);
      if (!asset) {
        throw new NotFoundException("Kode QR aset tidak ditemukan pada tenant ini");
      }
      outletId = asset.outletId;
      assetId = asset.id;
    }

    if (!outletId) {
      throw new BadRequestException("Outlet wajib dipilih jika tidak menggunakan scan QR");
    }

    const outlet = this.tenantsService.getOutlet(tenantId, outletId);
    if (outlet.status !== "ACTIVE_RETAINER" && !input.allowAuditOverride) {
      throw new UnprocessableEntityException(
        "Outlet belum berstatus ACTIVE_RETAINER; selesaikan Activation Gate terlebih dahulu"
      );
    }

    const nowIso = now.toISOString();
    const rulesSnapshot = this.tenantsService.getContractSnapshot(tenantId);
    const sla = calculateWitaSlaTargets(outlet.zone, input.priority, now);

    // Warranty 30/90 day retention auto-detection (T4.5)
    let warrantySourceWoId: string | null = null;
    if (assetId) {
      const priorCompleted = Array.from(this.tickets.values())
        .filter(
          (t) =>
            t.tenantId === tenantId &&
            t.assetId === assetId &&
            t.status === "COMPLETED" &&
            t.completedAt !== null &&
            t.warrantyDays !== null
        )
        .sort((a, b) => new Date(b.completedAt!).getTime() - new Date(a.completedAt!).getTime());

      const matched = priorCompleted.find((prev) =>
        isWithinWarrantyRetention(prev.completedAt!, nowIso, prev.warrantyDays!)
      );
      if (matched) {
        warrantySourceWoId = matched.id;
      }
    }

    this.ticketSequence += 1;
    const record: HelpdeskTicketRecord = {
      id: crypto.randomUUID(),
      ticketCode: `NR-${this.ticketSequence}`,
      tenantId,
      outletId: outlet.id,
      outletName: outlet.name,
      zone: outlet.zone,
      assetId,
      assignedTechnicianId: null,
      priority: input.priority,
      status: warrantySourceWoId ? "WARRANTY_CANDIDATE" : "OPEN",
      title: input.title,
      description: input.description,
      nightWorkScheduled: false,
      nightWorkSlotWita: null,
      rulesSnapshot,
      slaResponseDueAt: sla.responseDueAt,
      slaDueAt: sla.resolutionDueAt,
      slaPausedSeconds: 0,
      warrantyDays: null,
      warrantySourceWoId,
      clientChargeIdr: null,
      completedAt: null,
      clientOperationId: input.clientOperationId,
      createdAt: nowIso,
    };

    this.tickets.set(record.id, record);
    this.operationIndex.set(input.clientOperationId, record.id);
    return { ticket: record, idempotentReplay: false };
  }

  listTickets(tenantId: string): HelpdeskTicketRecord[] {
    return Array.from(this.tickets.values()).filter((t) => t.tenantId === tenantId);
  }

  getTicket(tenantId: string, ticketId: string): HelpdeskTicketRecord {
    const ticket = this.tickets.get(ticketId);
    if (!ticket || ticket.tenantId !== tenantId) {
      throw new NotFoundException("Tiket helpdesk tidak ditemukan");
    }
    return ticket;
  }

  triageTicket(
    tenantId: string,
    ticketId: string,
    input: TriageTicketInput
  ): HelpdeskTicketRecord {
    const current = this.getTicket(tenantId, ticketId);
    const sla = calculateWitaSlaTargets(
      current.zone,
      input.priority,
      new Date(current.createdAt)
    );
    const adjustedDueMs = new Date(sla.resolutionDueAt).getTime() + current.slaPausedSeconds * 1000;

    const updated: HelpdeskTicketRecord = {
      ...current,
      priority: input.priority,
      assignedTechnicianId: input.assignedTechnicianId,
      nightWorkScheduled: input.nightWorkScheduled,
      nightWorkSlotWita: input.nightWorkScheduled ? (input.nightWorkSlotWita ?? "22:00-04:00 WITA") : null,
      status: current.status === "OPEN" ? "ASSIGNED" : current.status,
      slaResponseDueAt: sla.responseDueAt,
      slaDueAt: new Date(adjustedDueMs).toISOString(),
    };
    this.tickets.set(ticketId, updated);
    return updated;
  }

  /**
   * Technician requests a manual Clock Stop (PARTS_INDENT / ACCESS_PENDING).
   * Always starts as PENDING_APPROVAL; rejects backdating & overlapping intervals (T4.4).
   */
  requestClockStop(
    tenantId: string,
    ticketId: string,
    input: RequestClockStopInput,
    technicianId: string,
    now = new Date()
  ): ClockStopRecord {
    const ticket = this.getTicket(tenantId, ticketId);
    const startedMs = new Date(input.startedAt).getTime();
    const createdMs = new Date(ticket.createdAt).getTime();

    if (startedMs < createdMs || now.getTime() - startedMs > MAX_BACKDATE_TOLERANCE_MS) {
      throw new BadRequestException("Backdate Clock Stop ditolak (waktu mulai tidak valid)");
    }

    this.assertNoClockStopOverlap(tenantId, ticketId, startedMs, null);

    const record: ClockStopRecord = {
      id: crypto.randomUUID(),
      tenantId,
      workOrderId: ticketId,
      reason: input.reason,
      approvalStatus: "PENDING_APPROVAL",
      requestedBy: technicianId,
      approvedBy: null,
      notes: input.notes,
      startedAt: new Date(startedMs).toISOString(),
      endedAt: null,
      createdAt: now.toISOString(),
    };
    this.clockStops.set(record.id, record);
    return record;
  }

  /**
   * System auto-pause ONLY for AWAITING_APPROVAL (RAB > Rp1.500.000).
   */
  startSystemApprovalClockStop(
    tenantId: string,
    ticketId: string,
    actorId: string,
    now = new Date()
  ): ClockStopRecord {
    const ticket = this.getTicket(tenantId, ticketId);
    const startedMs = now.getTime();
    this.assertNoClockStopOverlap(tenantId, ticketId, startedMs, null);

    const record: ClockStopRecord = {
      id: crypto.randomUUID(),
      tenantId,
      workOrderId: ticketId,
      reason: "AWAITING_APPROVAL",
      approvalStatus: "APPROVED",
      requestedBy: actorId,
      approvedBy: actorId,
      notes: "Auto Clock Stop: menunggu persetujuan RAB > Rp1.500.000",
      startedAt: now.toISOString(),
      endedAt: null,
      createdAt: now.toISOString(),
    };
    this.clockStops.set(record.id, record);
    this.tickets.set(ticketId, { ...ticket, status: "CLOCK_STOPPED" });
    return record;
  }

  reviewClockStop(
    tenantId: string,
    clockStopId: string,
    input: ReviewClockStopInput,
    picId: string
  ): ClockStopRecord {
    const cs = this.clockStops.get(clockStopId);
    if (!cs || cs.tenantId !== tenantId) {
      throw new NotFoundException("Pengajuan Clock Stop tidak ditemukan");
    }
    if (cs.approvalStatus !== "PENDING_APPROVAL") {
      throw new ConflictException("Pengajuan Clock Stop sudah diputuskan sebelumnya");
    }

    const updated: ClockStopRecord = {
      ...cs,
      approvalStatus: input.decision,
      approvedBy: picId,
    };
    this.clockStops.set(clockStopId, updated);

    if (input.decision === "APPROVED") {
      const ticket = this.getTicket(tenantId, cs.workOrderId);
      this.tickets.set(ticket.id, { ...ticket, status: "CLOCK_STOPPED" });
    }
    return updated;
  }

  endClockStop(
    tenantId: string,
    clockStopId: string,
    endedAt = new Date()
  ): { clockStop: ClockStopRecord; ticket: HelpdeskTicketRecord } {
    const cs = this.clockStops.get(clockStopId);
    if (!cs || cs.tenantId !== tenantId) {
      throw new NotFoundException("Clock Stop tidak ditemukan");
    }
    if (cs.endedAt !== null) {
      throw new ConflictException("Clock Stop sudah diakhiri sebelumnya");
    }

    const startMs = new Date(cs.startedAt).getTime();
    const endMs = endedAt.getTime();
    if (endMs < startMs) {
      throw new BadRequestException("Waktu selesai Clock Stop tidak boleh sebelum waktu mulai");
    }

    const updatedCs: ClockStopRecord = { ...cs, endedAt: endedAt.toISOString() };
    this.clockStops.set(clockStopId, updatedCs);

    const ticket = this.getTicket(tenantId, cs.workOrderId);
    let updatedTicket = ticket;

    if (cs.approvalStatus === "APPROVED") {
      const pausedSeconds = Math.floor((endMs - startMs) / 1000);
      const nextPaused = ticket.slaPausedSeconds + pausedSeconds;
      const nextDue = new Date(new Date(ticket.slaDueAt).getTime() + pausedSeconds * 1000);
      updatedTicket = {
        ...ticket,
        status: "IN_PROGRESS",
        slaPausedSeconds: nextPaused,
        slaDueAt: nextDue.toISOString(),
      };
      this.tickets.set(ticket.id, updatedTicket);
    }

    return { clockStop: updatedCs, ticket: updatedTicket };
  }

  completeTicket(
    tenantId: string,
    ticketId: string,
    warrantyDays: 30 | 90 | null,
    completedAt = new Date()
  ): HelpdeskTicketRecord {
    const current = this.getTicket(tenantId, ticketId);
    const completed: HelpdeskTicketRecord = {
      ...current,
      status: "COMPLETED",
      warrantyDays,
      completedAt: completedAt.toISOString(),
    };
    this.tickets.set(ticketId, completed);
    return completed;
  }

  validateWarrantyClaim(
    tenantId: string,
    ticketId: string,
    input: ValidateWarrantyInput
  ): HelpdeskTicketRecord {
    const current = this.getTicket(tenantId, ticketId);
    if (current.status !== "WARRANTY_CANDIDATE") {
      throw new ConflictException("Tiket bukan berstatus WARRANTY_CANDIDATE");
    }

    const updated: HelpdeskTicketRecord = input.approved
      ? { ...current, status: "WARRANTY_CLAIM", clientChargeIdr: 0 }
      : { ...current, status: "OPEN", warrantySourceWoId: null };
    this.tickets.set(ticketId, updated);
    return updated;
  }

  listClockStops(tenantId: string, ticketId?: string): ClockStopRecord[] {
    return Array.from(this.clockStops.values()).filter(
      (c) => c.tenantId === tenantId && (!ticketId || c.workOrderId === ticketId)
    );
  }

  private assertNoClockStopOverlap(
    tenantId: string,
    ticketId: string,
    newStartMs: number,
    newEndMs: number | null
  ): void {
    const effectiveNewEnd = newEndMs ?? Number.POSITIVE_INFINITY;
    const activeStops = this.listClockStops(tenantId, ticketId).filter(
      (c) => c.approvalStatus !== "REJECTED"
    );

    for (const existing of activeStops) {
      const existingStart = new Date(existing.startedAt).getTime();
      const existingEnd = existing.endedAt
        ? new Date(existing.endedAt).getTime()
        : Number.POSITIVE_INFINITY;
      if (newStartMs < existingEnd && existingStart < effectiveNewEnd) {
        throw new ConflictException("Overlap Clock Stop ditolak: sudah ada jeda aktif pada rentang waktu ini");
      }
    }
  }
}
