-- Nata Raksa v2.1 — Migration 0002: Operations, Finance & Outbox Tables (T1.2)
-- Covers: work_orders, work_order_clock_stops, rab_quotes, approval_tokens,
--         wallet_accounts, wallet_holds, deposit_ledger_entries, media_attachments, outbox_events

-- 6. work_orders
CREATE TABLE IF NOT EXISTS work_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE RESTRICT,
  asset_id UUID REFERENCES assets(id) ON DELETE RESTRICT,
  parent_work_order_id UUID REFERENCES work_orders(id) ON DELETE RESTRICT,
  assigned_technician_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  type TEXT NOT NULL
    CHECK (type IN ('PM', 'CORRECTIVE', 'REMEDIATION', 'WARRANTY')),
  priority TEXT NOT NULL
    CHECK (priority IN ('P1', 'P2', 'P3')),
  status TEXT NOT NULL DEFAULT 'OPEN'
    CHECK (status IN (
      'OPEN',
      'ASSIGNED',
      'IN_PROGRESS',
      'CLOCK_STOPPED',
      'PENDING_QC',
      'COMPLETED',
      'CANCELLED',
      'WARRANTY_CANDIDATE',
      'WARRANTY_CLAIM'
    )),
  rules_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  sla_due_at TIMESTAMPTZ,
  sla_paused_seconds INTEGER NOT NULL DEFAULT 0 CHECK (sla_paused_seconds >= 0),
  warranty_days INTEGER CHECK (warranty_days IN (30, 90)),
  completed_at TIMESTAMPTZ,
  client_signed_at TIMESTAMPTZ,
  client_operation_id UUID NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_work_orders_tenant_id ON work_orders (tenant_id);
CREATE INDEX IF NOT EXISTS idx_work_orders_outlet_status ON work_orders (outlet_id, status);
CREATE INDEX IF NOT EXISTS idx_work_orders_asset_completed ON work_orders (asset_id, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_work_orders_assigned_tech ON work_orders (assigned_technician_id, status);
CREATE INDEX IF NOT EXISTS idx_work_orders_parent ON work_orders (parent_work_order_id);

-- 7. work_order_clock_stops (append-only enforced in 0003)
CREATE TABLE IF NOT EXISTS work_order_clock_stops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  work_order_id UUID NOT NULL REFERENCES work_orders(id) ON DELETE RESTRICT,
  reason TEXT NOT NULL
    CHECK (reason IN ('AWAITING_APPROVAL', 'PARTS_INDENT', 'ACCESS_PENDING')),
  approval_status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL'
    CHECK (approval_status IN ('PENDING_APPROVAL', 'APPROVED', 'REJECTED')),
  requested_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  approved_by UUID REFERENCES users(id) ON DELETE RESTRICT,
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (ended_at IS NULL OR ended_at >= started_at)
);

CREATE INDEX IF NOT EXISTS idx_clock_stops_tenant_id ON work_order_clock_stops (tenant_id);
CREATE INDEX IF NOT EXISTS idx_clock_stops_work_order_id ON work_order_clock_stops (work_order_id, started_at);

-- 8. rab_quotes (Cost + Fee 20% + Tax, uniform <=1.5M vs >1.5M threshold)
CREATE TABLE IF NOT EXISTS rab_quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  work_order_id UUID NOT NULL REFERENCES work_orders(id) ON DELETE RESTRICT,
  version_no INTEGER NOT NULL DEFAULT 1 CHECK (version_no >= 1),
  subtotal_cost_idr BIGINT NOT NULL CHECK (subtotal_cost_idr >= 0),
  fee_idr BIGINT NOT NULL CHECK (fee_idr >= 0),
  tax_idr BIGINT NOT NULL DEFAULT 0 CHECK (tax_idr >= 0),
  total_final_idr BIGINT NOT NULL CHECK (total_final_idr >= 0),
  requires_approval BOOLEAN NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN (
      'DRAFT',
      'AWAITING_APPROVAL',
      'APPROVED',
      'REJECTED',
      'UNFUNDED_EMERGENCY'
    )),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (work_order_id, version_no)
);

CREATE INDEX IF NOT EXISTS idx_rab_quotes_tenant_id ON rab_quotes (tenant_id);
CREATE INDEX IF NOT EXISTS idx_rab_quotes_work_order_id ON rab_quotes (work_order_id);

-- 9. approval_tokens (single-use cryptographic hash, 6-hour TTL)
CREATE TABLE IF NOT EXISTS approval_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  rab_quote_id UUID NOT NULL REFERENCES rab_quotes(id) ON DELETE RESTRICT,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  approved_by_meta JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_approval_tokens_tenant_id ON approval_tokens (tenant_id);
CREATE INDEX IF NOT EXISTS idx_approval_tokens_rab_quote_id ON approval_tokens (rab_quote_id);

-- 10. wallet_accounts (1:1 per tenant, locked via SELECT ... FOR UPDATE)
CREATE TABLE IF NOT EXISTS wallet_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE RESTRICT,
  posted_balance_idr BIGINT NOT NULL DEFAULT 0 CHECK (posted_balance_idr >= 0),
  active_holds_idr BIGINT NOT NULL DEFAULT 0 CHECK (active_holds_idr >= 0),
  alert_threshold_idr BIGINT NOT NULL DEFAULT 0 CHECK (alert_threshold_idr >= 0),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (posted_balance_idr >= active_holds_idr)
);

-- 11. wallet_holds
CREATE TABLE IF NOT EXISTS wallet_holds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  wallet_account_id UUID NOT NULL REFERENCES wallet_accounts(id) ON DELETE RESTRICT,
  rab_quote_id UUID NOT NULL REFERENCES rab_quotes(id) ON DELETE RESTRICT,
  amount_idr BIGINT NOT NULL CHECK (amount_idr > 0),
  status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'CONSUMED', 'RELEASED', 'EXPIRED')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wallet_holds_tenant_id ON wallet_holds (tenant_id);
CREATE INDEX IF NOT EXISTS idx_wallet_holds_wallet_status ON wallet_holds (wallet_account_id, status);
CREATE INDEX IF NOT EXISTS idx_wallet_holds_rab_quote_id ON wallet_holds (rab_quote_id);

-- 12. deposit_ledger_entries (append-only enforced in 0003; reversal via reversal_of_id)
CREATE TABLE IF NOT EXISTS deposit_ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  wallet_account_id UUID NOT NULL REFERENCES wallet_accounts(id) ON DELETE RESTRICT,
  work_order_id UUID REFERENCES work_orders(id) ON DELETE RESTRICT,
  reversal_of_id UUID REFERENCES deposit_ledger_entries(id) ON DELETE RESTRICT,
  idempotency_key TEXT NOT NULL UNIQUE,
  entry_type TEXT NOT NULL
    CHECK (entry_type IN ('TOPUP', 'CORRECTIVE_DEBIT', 'REVERSAL')),
  direction TEXT NOT NULL
    CHECK (direction IN ('CREDIT', 'DEBIT')),
  amount_idr BIGINT NOT NULL CHECK (amount_idr > 0),
  receipt_object_key TEXT,
  verified_by UUID REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deposit_ledger_tenant_id ON deposit_ledger_entries (tenant_id);
CREATE INDEX IF NOT EXISTS idx_deposit_ledger_wallet_created
  ON deposit_ledger_entries (wallet_account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_deposit_ledger_work_order_id ON deposit_ledger_entries (work_order_id);

-- 13. media_attachments (server_received_at is authoritative)
CREATE TABLE IF NOT EXISTS media_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  work_order_id UUID NOT NULL REFERENCES work_orders(id) ON DELETE RESTRICT,
  media_upload_id UUID NOT NULL UNIQUE,
  stage TEXT NOT NULL
    CHECK (stage IN ('BEFORE', 'DURING', 'AFTER', 'RECEIPT', 'BAST')),
  object_key TEXT NOT NULL,
  sha256_hash TEXT NOT NULL,
  client_captured_at TIMESTAMPTZ,
  server_received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_media_attachments_tenant_id ON media_attachments (tenant_id);
CREATE INDEX IF NOT EXISTS idx_media_attachments_work_order_stage
  ON media_attachments (work_order_id, stage);

-- 14. outbox_events (transactional outbox consumed by BullMQ worker)
CREATE TABLE IF NOT EXISTS outbox_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'PROCESSED', 'DLQ')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_retry_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_outbox_events_tenant_id ON outbox_events (tenant_id);
CREATE INDEX IF NOT EXISTS idx_outbox_events_pending_retry
  ON outbox_events (status, next_retry_at)
  WHERE status = 'PENDING';
