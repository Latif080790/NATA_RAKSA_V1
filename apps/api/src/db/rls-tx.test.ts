import { describe, expect, it, vi } from "vitest";
import type { PoolClient } from "pg";
import { withTenantTx } from "./rls-tx.js";

describe("withTenantTx RLS transaction wrapper (T0.7)", () => {
  const validCtx = {
    tenantId: "11111111-1111-4111-8111-111111111111",
    userId: "22222222-2222-4222-8222-222222222222",
    role: "TECHNICAL_PIC" as const,
  };

  it("sets transaction-local RLS session variables, commits, and releases client", async () => {
    const calls: Array<{ sql: string; params?: unknown[] }> = [];
    const release = vi.fn();
    const client = {
      query: vi.fn(async (sql: string, params?: unknown[]) => {
        calls.push({ sql, params });
        return { rows: [] };
      }),
      release,
    } as unknown as PoolClient;

    const result = await withTenantTx({ connect: async () => client }, validCtx, async (tx) => {
      await tx.query("SELECT 1");
      return "ok";
    });

    expect(result).toBe("ok");
    expect(calls.map((c) => c.sql)).toEqual([
      "BEGIN",
      "SELECT set_config('app.current_tenant_id', $1, true)",
      "SELECT set_config('app.current_user_id', $1, true)",
      "SELECT set_config('app.current_role', $1, true)",
      "SELECT 1",
      "COMMIT",
    ]);
    expect(calls[1]?.params).toEqual([validCtx.tenantId]);
    expect(calls[2]?.params).toEqual([validCtx.userId]);
    expect(calls[3]?.params).toEqual([validCtx.role]);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it("rolls back and releases client when work throws", async () => {
    const sqls: string[] = [];
    const release = vi.fn();
    const client = {
      query: vi.fn(async (sql: string) => {
        sqls.push(sql);
        return { rows: [] };
      }),
      release,
    } as unknown as PoolClient;

    await expect(
      withTenantTx({ connect: async () => client }, validCtx, async () => {
        throw new Error("boom");
      })
    ).rejects.toThrow("boom");

    expect(sqls[0]).toBe("BEGIN");
    expect(sqls[sqls.length - 1]).toBe("ROLLBACK");
    expect(release).toHaveBeenCalledTimes(1);
  });

  it("rejects invalid tenant UUID before opening a DB connection", async () => {
    const connect = vi.fn();
    await expect(
      withTenantTx(
        { connect },
        { tenantId: "not-a-uuid", userId: validCtx.userId, role: "FINANCE" },
        async () => "never"
      )
    ).rejects.toThrow();
    expect(connect).not.toHaveBeenCalled();
  });
});
