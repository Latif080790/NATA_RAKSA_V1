-- Nata Raksa v2.1 — Migration 0003: PostgreSQL RLS & Append-Only Triggers (T1.3)
-- Follows Postgres RLS performance best practices:
--   Wrap current_setting(...) inside (SELECT ...) so Postgres evaluates it once per statement.

-- Helper function blocking UPDATE and DELETE on append-only audit/financial tables
CREATE OR REPLACE FUNCTION nr_block_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only; % is prohibited (use reversal or new event entry)',
    TG_TABLE_NAME, TG_OP
    USING ERRCODE = '55000';
END;
$$;

-- Append-only trigger 1: deposit_ledger_entries
DROP TRIGGER IF EXISTS trg_deposit_ledger_entries_append_only ON deposit_ledger_entries;
CREATE TRIGGER trg_deposit_ledger_entries_append_only
  BEFORE UPDATE OR DELETE ON deposit_ledger_entries
  FOR EACH ROW
  EXECUTE FUNCTION nr_block_mutation();

-- Append-only trigger 2: work_order_clock_stops
DROP TRIGGER IF EXISTS trg_work_order_clock_stops_append_only ON work_order_clock_stops;
CREATE TRIGGER trg_work_order_clock_stops_append_only
  BEFORE UPDATE OR DELETE ON work_order_clock_stops
  FOR EACH ROW
  EXECUTE FUNCTION nr_block_mutation();

-- Enable & FORCE RLS on root table `tenants`
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenants_isolation_policy ON tenants;
CREATE POLICY tenants_isolation_policy ON tenants
  FOR ALL
  USING (
    (SELECT nullif(current_setting('app.current_role', true), '')) = 'OWNER_ADMIN'
    OR id = (SELECT nullif(current_setting('app.current_tenant_id', true), '')::uuid)
  )
  WITH CHECK (
    (SELECT nullif(current_setting('app.current_role', true), '')) = 'OWNER_ADMIN'
    OR id = (SELECT nullif(current_setting('app.current_tenant_id', true), '')::uuid)
  );

-- Enable & FORCE RLS on `users` (allows internal staff with NULL tenant_id for OWNER_ADMIN)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS users_isolation_policy ON users;
CREATE POLICY users_isolation_policy ON users
  FOR ALL
  USING (
    (SELECT nullif(current_setting('app.current_role', true), '')) = 'OWNER_ADMIN'
    OR tenant_id = (SELECT nullif(current_setting('app.current_tenant_id', true), '')::uuid)
  )
  WITH CHECK (
    (SELECT nullif(current_setting('app.current_role', true), '')) = 'OWNER_ADMIN'
    OR tenant_id = (SELECT nullif(current_setting('app.current_tenant_id', true), '')::uuid)
  );

-- Enable & FORCE strict tenant_id RLS on all 12 tenant-scoped business tables
DO $$
DECLARE
  tbl TEXT;
  tenant_tables TEXT[] := ARRAY[
    'outlets',
    'assets',
    'audit_findings',
    'work_orders',
    'work_order_clock_stops',
    'rab_quotes',
    'approval_tokens',
    'wallet_accounts',
    'wallet_holds',
    'deposit_ledger_entries',
    'media_attachments',
    'outbox_events'
  ];
BEGIN
  FOREACH tbl IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_isolation', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL
       USING (
         (SELECT nullif(current_setting(''app.current_role'', true), '''')) = ''OWNER_ADMIN''
         OR tenant_id = (SELECT nullif(current_setting(''app.current_tenant_id'', true), '''')::uuid)
       )
       WITH CHECK (
         (SELECT nullif(current_setting(''app.current_role'', true), '''')) = ''OWNER_ADMIN''
         OR tenant_id = (SELECT nullif(current_setting(''app.current_tenant_id'', true), '''')::uuid)
       )',
      tbl || '_tenant_isolation',
      tbl
    );
  END LOOP;
END
$$;
