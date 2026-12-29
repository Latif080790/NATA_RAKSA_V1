# ADR-001: Unified PostgreSQL RLS Transaction Wrapper (`withTenantTx`)

- **Status:** Accepted
- **Date:** 2026-12-29
- **Context:** Multi-tenant data (Bakmi Akiu & klien masa depan) berbagi satu database PostgreSQL 16+ dan *connection pool* yang sama untuk HTTP API dan BullMQ worker. Filter aplikasi saja berisiko kebocoran lintas tenant saat bug query atau reuse koneksi.
- **Decision:**
  1. Role aplikasi `nr_app` dibuat `NOSUPERUSER NOBYPASSRLS` ([init-roles.sql](../../infra/postgres/init-roles.sql)).
  2. Seluruh 14 tabel bisnis mengaktifkan `ENABLE` + `FORCE ROW LEVEL SECURITY` dengan pola `(SELECT nullif(current_setting('app.current_tenant_id', true), '')::uuid)` agar dievaluasi sekali per statement.
  3. Setiap akses DB wajib melewati `withTenantTx` ([rls-tx.ts](../../apps/api/src/db/rls-tx.ts)) yang mengeksekusi `BEGIN` dan `set_config(..., true)` (transaction-local) sehingga `COMMIT`/`ROLLBACK` otomatis membersihkan konteks sebelum koneksi kembali ke pool.
- **Consequences:** 0 kebocoran lintas tenant pada HTTP API maupun background worker; setiap endpoint/worker wajib membawa `TenantContext` valid (UUID).
