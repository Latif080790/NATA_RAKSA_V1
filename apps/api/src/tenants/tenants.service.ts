import crypto from "node:crypto";
import { Injectable, NotFoundException } from "@nestjs/common";
import {
  createContractSnapshot,
  type ContractSnapshot,
  type CreateOutletInput,
  type CreateTenantInput,
  type OutletRecord,
  type TenantRecord,
  type UpdateContractInput,
} from "@nata-raksa/shared";
import {
  BAKMI_AKIU_CONTRACT_BASELINE,
  BAKMI_AKIU_OUTLETS,
  BAKMI_AKIU_TENANT_ID,
} from "../db/seed-bakmi-akiu.js";

export interface ContractAuditEntry {
  id: string;
  tenantId: string;
  actorId: string;
  previousVersion: number;
  newVersion: number;
  reason: string;
  timestamp: string;
}

@Injectable()
export class TenantsService {
  private readonly tenants = new Map<string, TenantRecord>();
  private readonly outlets = new Map<string, OutletRecord>();
  private readonly contractAuditLog: ContractAuditEntry[] = [];

  constructor() {
    this.seedBaseline();
  }

  private seedBaseline(): void {
    const now = new Date().toISOString();
    this.tenants.set(BAKMI_AKIU_TENANT_ID, {
      id: BAKMI_AKIU_TENANT_ID,
      name: "Bakmi Akiu",
      industryCode: "FNB",
      contractStart: "2026-01-01",
      contractEnd: "2026-12-31",
      status: "ACTIVE",
      contractConfig: {
        version: BAKMI_AKIU_CONTRACT_BASELINE.version,
        retainerPerOutletIdr: BAKMI_AKIU_CONTRACT_BASELINE.retainerPerOutletIdr,
        auditFeePerOutletIdr: BAKMI_AKIU_CONTRACT_BASELINE.auditFeePerOutletIdr,
        depositInitialIdr: BAKMI_AKIU_CONTRACT_BASELINE.depositInitialIdr,
        depositAlertPct: BAKMI_AKIU_CONTRACT_BASELINE.depositAlertPct,
        approvalThresholdIdr: BAKMI_AKIU_CONTRACT_BASELINE.approvalThresholdIdr,
        feePct: BAKMI_AKIU_CONTRACT_BASELINE.feePct,
        taxPct: BAKMI_AKIU_CONTRACT_BASELINE.taxPct,
      },
      createdAt: now,
    });

    for (const o of BAKMI_AKIU_OUTLETS) {
      this.outlets.set(o.id, {
        id: o.id,
        tenantId: BAKMI_AKIU_TENANT_ID,
        name: o.name,
        zone: o.zone,
        status: "AUDIT",
        activatedAt: null,
        bastDocumentKey: null,
        createdAt: now,
      });
    }
  }

  listTenants(): TenantRecord[] {
    return Array.from(this.tenants.values());
  }

  getTenant(tenantId: string): TenantRecord {
    const tenant = this.tenants.get(tenantId);
    if (!tenant) {
      throw new NotFoundException("Tenant tidak ditemukan");
    }
    return tenant;
  }

  createTenant(input: CreateTenantInput): TenantRecord {
    const record: TenantRecord = {
      id: crypto.randomUUID(),
      name: input.name,
      industryCode: input.industryCode,
      contractStart: input.contractStart,
      contractEnd: input.contractEnd,
      status: "ACTIVE",
      contractConfig: input.contractConfig,
      createdAt: new Date().toISOString(),
    };
    this.tenants.set(record.id, record);
    return record;
  }

  updateContract(
    tenantId: string,
    input: UpdateContractInput,
    actorId: string
  ): { tenant: TenantRecord; audit: ContractAuditEntry } {
    const existing = this.getTenant(tenantId);
    const previousVersion = existing.contractConfig.version;
    const newVersion = previousVersion + 1;

    const updated: TenantRecord = {
      ...existing,
      contractConfig: {
        ...input.contractConfig,
        version: newVersion,
      },
    };
    this.tenants.set(tenantId, updated);

    const audit: ContractAuditEntry = {
      id: crypto.randomUUID(),
      tenantId,
      actorId,
      previousVersion,
      newVersion,
      reason: input.reason,
      timestamp: new Date().toISOString(),
    };
    this.contractAuditLog.push(audit);
    return { tenant: updated, audit };
  }

  listOutlets(tenantId: string, zone?: string): OutletRecord[] {
    this.getTenant(tenantId);
    return Array.from(this.outlets.values()).filter(
      (o) => o.tenantId === tenantId && (!zone || o.zone === zone)
    );
  }

  getOutlet(tenantId: string, outletId: string): OutletRecord {
    const outlet = this.outlets.get(outletId);
    if (!outlet || outlet.tenantId !== tenantId) {
      throw new NotFoundException("Outlet tidak ditemukan untuk tenant ini");
    }
    return outlet;
  }

  updateOutletState(
    tenantId: string,
    outletId: string,
    patch: Partial<Pick<OutletRecord, "status" | "activatedAt" | "bastDocumentKey">>
  ): OutletRecord {
    const current = this.getOutlet(tenantId, outletId);
    const updated: OutletRecord = { ...current, ...patch };
    this.outlets.set(outletId, updated);
    return updated;
  }

  createOutlet(tenantId: string, input: CreateOutletInput): OutletRecord {
    this.getTenant(tenantId);
    const outlet: OutletRecord = {
      id: crypto.randomUUID(),
      tenantId,
      name: input.name,
      zone: input.zone,
      status: "AUDIT",
      activatedAt: null,
      bastDocumentKey: null,
      createdAt: new Date().toISOString(),
    };
    this.outlets.set(outlet.id, outlet);
    return outlet;
  }

  getContractSnapshot(tenantId: string): ContractSnapshot {
    const tenant = this.getTenant(tenantId);
    return createContractSnapshot(tenant.id, tenant.contractConfig);
  }

  getContractAuditLog(tenantId: string): ContractAuditEntry[] {
    return this.contractAuditLog.filter((a) => a.tenantId === tenantId);
  }
}
