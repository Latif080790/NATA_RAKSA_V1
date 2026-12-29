import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { listMigrationFiles, MIGRATIONS_DIR } from "./migrate.js";

const EXPECTED_TABLES = [
  "tenants",
  "users",
  "outlets",
  "assets",
  "audit_findings",
  "work_orders",
  "work_order_clock_stops",
  "rab_quotes",
  "approval_tokens",
  "wallet_accounts",
  "wallet_holds",
  "deposit_ledger_entries",
  "media_attachments",
  "outbox_events",
];

describe("Phase 1 PostgreSQL Migrations, RLS & Append-Only Triggers (T1.1-T1.3)", () => {
  const files = listMigrationFiles();
  const fullSql = files
    .map((f) => fs.readFileSync(path.join(MIGRATIONS_DIR, f), "utf8"))
    .join("\n");

  it("defines all 14 PRD Bab 6 tables with BIGINT monetary columns and zero FLOAT", () => {
    expect(files).toEqual([
      "0001_core_multi_tenant.sql",
      "0002_operations_finance_outbox.sql",
      "0003_rls_and_append_only_triggers.sql",
    ]);

    for (const table of EXPECTED_TABLES) {
      expect(fullSql).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }

    expect(fullSql).not.toMatch(/\b(FLOAT|DOUBLE PRECISION|REAL)\b/i);
    expect(fullSql).toContain("posted_balance_idr BIGINT");
    expect(fullSql).toContain("amount_idr BIGINT NOT NULL CHECK (amount_idr > 0)");
  });

  it("enables and forces RLS on all 14 tables and blocks UPDATE/DELETE on append-only tables", () => {
    const rlsSql = fs.readFileSync(
      path.join(MIGRATIONS_DIR, "0003_rls_and_append_only_triggers.sql"),
      "utf8"
    );

    expect(rlsSql).toContain("BEFORE UPDATE OR DELETE ON deposit_ledger_entries");
    expect(rlsSql).toContain("BEFORE UPDATE OR DELETE ON work_order_clock_stops");
    expect(rlsSql).toContain("ALTER TABLE tenants ENABLE ROW LEVEL SECURITY");
    expect(rlsSql).toContain("ALTER TABLE tenants FORCE ROW LEVEL SECURITY");
    expect(rlsSql).toContain("ALTER TABLE users ENABLE ROW LEVEL SECURITY");
    expect(rlsSql).toContain("ALTER TABLE users FORCE ROW LEVEL SECURITY");

    for (const tbl of EXPECTED_TABLES.filter((t) => t !== "tenants" && t !== "users")) {
      expect(rlsSql).toContain(`'${tbl}'`);
    }

    // Performance best practice: current_setting wrapped inside SELECT
    expect(rlsSql).toContain("SELECT nullif(current_setting(''app.current_tenant_id''");
  });
});
