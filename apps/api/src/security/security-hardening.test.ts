import { describe, expect, it, vi } from "vitest";
import type { PoolClient } from "pg";
import { canViewFinancials } from "@nata-raksa/shared";
import { REDACT_PATHS } from "../common/logger.js";
import { withTenantTx } from "../db/rls-tx.js";
import { StorageService } from "../storage/storage.service.js";

describe("Security Hardening & Zero Cross-Tenant Leakage Audit (T8.1)", () => {
  it("redacts authorization headers, cookies, tokens, and pre-signed URLs from Pino logs", () => {
    expect(REDACT_PATHS).toContain("req.headers.authorization");
    expect(REDACT_PATHS).toContain("req.headers.cookie");
    expect(REDACT_PATHS).toContain("*.presignedUrl");
    expect(REDACT_PATHS).toContain("*.magicLink");
    expect(REDACT_PATHS).toContain("*.refreshToken");
  });

  it("resets transaction-local tenant context cleanly across Tenant A -> Tenant B pooled connection reuse", async () => {
    const tenantA = "11111111-1111-4111-8111-111111111111";
    const tenantB = "22222222-2222-4222-8222-222222222222";
    const userA = "33333333-3333-4333-8333-333333333333";
    const userB = "44444444-4444-4444-8444-444444444444";

    let currentTenant: string | null = null;
    const sharedPooledClient = {
      query: vi.fn(async (sql: string, params?: unknown[]) => {
        if (sql.includes("app.current_tenant_id")) currentTenant = String(params?.[0] ?? "");
        if (sql === "COMMIT" || sql === "ROLLBACK") currentTenant = null; // transaction-local reset!
        return { rows: [{ tenant: currentTenant }] };
      }),
      release: vi.fn(),
    } as unknown as PoolClient;

    const pool = { connect: async () => sharedPooledClient };

    const seenA = await withTenantTx(
      pool,
      { tenantId: tenantA, userId: userA, role: "CLIENT_HQ" },
      async (tx) => (await tx.query("SELECT tenant")).rows[0]?.tenant
    );
    expect(seenA).toBe(tenantA);
    expect(currentTenant).toBeNull(); // Cleaned on COMMIT

    const seenB = await withTenantTx(
      pool,
      { tenantId: tenantB, userId: userB, role: "CLIENT_HQ" },
      async (tx) => (await tx.query("SELECT tenant")).rows[0]?.tenant
    );
    expect(seenB).toBe(tenantB);
    expect(currentTenant).toBeNull();
  });

  it("enforces strict role isolation and tenant-prefixed media access", () => {
    expect(canViewFinancials("TECHNICIAN")).toBe(false);
    expect(canViewFinancials("OUTLET_MANAGER")).toBe(false);

    const storage = new StorageService();
    const tenantA = "11111111-1111-4111-8111-111111111111";
    const tenantB = "22222222-2222-4222-8222-222222222222";
    expect(() => storage.createDownloadPresignedUrl(tenantB, `${tenantA}/receipts/1.jpg`)).toThrow();
  });
});
