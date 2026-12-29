import type { BaliZone, UserRole } from "@nata-raksa/shared";
import {
  APPROVAL_THRESHOLD_IDR,
  DEFAULT_DEPOSIT_ALERT_PCT,
  DEFAULT_FEE_PCT,
} from "@nata-raksa/shared";
import pg from "pg";
import { AuthService } from "../auth/auth.service.js";

export const BAKMI_AKIU_TENANT_ID = "10000000-0000-4000-8000-000000000001";

export const BAKMI_AKIU_CONTRACT_BASELINE = {
  version: 1,
  retainerPerOutletIdr: 2_500_000,
  auditFeePerOutletIdr: 1_000_000,
  depositInitialIdr: 20_000_000,
  depositAlertPct: DEFAULT_DEPOSIT_ALERT_PCT,
  approvalThresholdIdr: Number(APPROVAL_THRESHOLD_IDR),
  feePct: DEFAULT_FEE_PCT,
  taxPct: 0,
  timezone: "Asia/Makassar",
} as const;

export interface SeedOutlet {
  id: string;
  name: string;
  zone: BaliZone;
}

export const BAKMI_AKIU_OUTLETS: readonly SeedOutlet[] = [
  { id: "20000000-0000-4000-8000-000000000001", name: "Bakmi Akiu Renon", zone: "DENPASAR" },
  { id: "20000000-0000-4000-8000-000000000002", name: "Bakmi Akiu Teuku Umar", zone: "DENPASAR" },
  { id: "20000000-0000-4000-8000-000000000003", name: "Bakmi Akiu Kuta", zone: "BADUNG_SEL" },
  { id: "20000000-0000-4000-8000-000000000004", name: "Bakmi Akiu Jimbaran", zone: "BADUNG_SEL" },
  { id: "20000000-0000-4000-8000-000000000005", name: "Bakmi Akiu Canggu", zone: "BADUNG_UT" },
  { id: "20000000-0000-4000-8000-000000000006", name: "Bakmi Akiu Seminyak", zone: "BADUNG_UT" },
  { id: "20000000-0000-4000-8000-000000000007", name: "Bakmi Akiu Ubud", zone: "GIANYAR" },
  { id: "20000000-0000-4000-8000-000000000008", name: "Bakmi Akiu Sanur Bypass", zone: "GIANYAR" },
];

export interface SeedUser {
  id: string;
  tenantId: string | null;
  role: UserRole;
  email: string;
  fullName: string;
  phone: string;
}

export const PILOT_ROLE_FIXTURES: readonly SeedUser[] = [
  {
    id: "30000000-0000-4000-8000-000000000001",
    tenantId: null,
    role: "OWNER_ADMIN",
    email: "owner@nataraksa.id",
    fullName: "Moch. Latif Prasetya",
    phone: "+628110000001",
  },
  {
    id: "30000000-0000-4000-8000-000000000002",
    tenantId: BAKMI_AKIU_TENANT_ID,
    role: "TECHNICAL_PIC",
    email: "pic@nataraksa.id",
    fullName: "Putu PIC Teknis",
    phone: "+628110000002",
  },
  {
    id: "30000000-0000-4000-8000-000000000003",
    tenantId: BAKMI_AKIU_TENANT_ID,
    role: "TECHNICIAN",
    email: "teknisi@nataraksa.id",
    fullName: "Made Teknisi Lapangan",
    phone: "+628110000003",
  },
  {
    id: "30000000-0000-4000-8000-000000000004",
    tenantId: BAKMI_AKIU_TENANT_ID,
    role: "FINANCE",
    email: "finance@nataraksa.id",
    fullName: "Komang Finance",
    phone: "+628110000004",
  },
  {
    id: "30000000-0000-4000-8000-000000000005",
    tenantId: BAKMI_AKIU_TENANT_ID,
    role: "CLIENT_HQ",
    email: "hq@bakmiakiu.id",
    fullName: "Manajemen HQ Bakmi Akiu",
    phone: "+628110000005",
  },
  {
    id: "30000000-0000-4000-8000-000000000006",
    tenantId: BAKMI_AKIU_TENANT_ID,
    role: "OUTLET_MANAGER",
    email: "renon@bakmiakiu.id",
    fullName: "Kepala Outlet Renon",
    phone: "+628110000006",
  },
];

/**
 * Idempotent pilot seed for Bakmi Akiu (8 outlets across 4 Bali zones + 6 RBAC roles).
 */
export async function seedBakmiAkiu(connectionString: string, devPassword: string): Promise<void> {
  const pool = new pg.Pool({ connectionString });
  const auth = new AuthService();
  const passwordHash = await auth.hashPassword(devPassword);

  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('app.current_role', 'OWNER_ADMIN', true)");

      await client.query(
        `INSERT INTO tenants (id, name, industry_code, contract_config_jsonb, contract_start, contract_end, status)
         VALUES ($1, 'Bakmi Akiu', 'FNB', $2::jsonb, '2026-01-01', '2026-12-31', 'ACTIVE')
         ON CONFLICT (id) DO NOTHING`,
        [BAKMI_AKIU_TENANT_ID, JSON.stringify(BAKMI_AKIU_CONTRACT_BASELINE)]
      );

      for (const outlet of BAKMI_AKIU_OUTLETS) {
        await client.query(
          `INSERT INTO outlets (id, tenant_id, name, zone, status)
           VALUES ($1, $2, $3, $4, 'AUDIT')
           ON CONFLICT (id) DO NOTHING`,
          [outlet.id, BAKMI_AKIU_TENANT_ID, outlet.name, outlet.zone]
        );
      }

      const alertThresholdIdr =
        (BAKMI_AKIU_CONTRACT_BASELINE.depositInitialIdr *
          BAKMI_AKIU_CONTRACT_BASELINE.depositAlertPct) /
        100;

      await client.query(
        `INSERT INTO wallet_accounts (tenant_id, posted_balance_idr, active_holds_idr, alert_threshold_idr)
         VALUES ($1, $2, 0, $3)
         ON CONFLICT (tenant_id) DO NOTHING`,
        [BAKMI_AKIU_TENANT_ID, BAKMI_AKIU_CONTRACT_BASELINE.depositInitialIdr, alertThresholdIdr]
      );

      for (const user of PILOT_ROLE_FIXTURES) {
        await client.query(
          `INSERT INTO users (id, tenant_id, role, email, full_name, phone, password_hash)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (email) DO NOTHING`,
          [user.id, user.tenantId, user.role, user.email, user.fullName, user.phone, passwordHash]
        );
      }

      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}
