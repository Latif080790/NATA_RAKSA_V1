import type { Pool, PoolClient } from "pg";
import { TenantContextSchema, type TenantContext } from "@nata-raksa/shared";

/**
 * Unified PostgreSQL RLS transaction wrapper for both HTTP API and BullMQ workers (T0.7).
 * Uses `set_config(..., true)` (transaction-local) so connection pool reuse never leaks tenant state.
 */
export async function withTenantTx<T>(
  pool: Pick<Pool, "connect">,
  rawContext: TenantContext,
  work: (client: PoolClient) => Promise<T>
): Promise<T> {
  const ctx = TenantContextSchema.parse(rawContext);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [ctx.tenantId]);
    await client.query("SELECT set_config('app.current_user_id', $1, true)", [ctx.userId]);
    await client.query("SELECT set_config('app.current_role', $1, true)", [ctx.role]);

    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
