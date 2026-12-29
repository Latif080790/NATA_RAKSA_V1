-- Nata Raksa v2.1 — Migration 0001: Core Multi-Tenant Tables (T1.1)
-- Covers: tenants, users, outlets, assets, audit_findings

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. tenants (root multi-tenant entity)
CREATE TABLE IF NOT EXISTS tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  industry_code TEXT NOT NULL DEFAULT 'FNB',
  contract_config_jsonb JSONB NOT NULL DEFAULT '{}'::jsonb,
  contract_start DATE NOT NULL,
  contract_end DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'SUSPENDED', 'ARCHIVED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (contract_end >= contract_start)
);

-- 2. users (tenant_id nullable for internal Nata Raksa staff)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) ON DELETE RESTRICT,
  role TEXT NOT NULL
    CHECK (role IN (
      'OWNER_ADMIN',
      'TECHNICAL_PIC',
      'TECHNICIAN',
      'FINANCE',
      'CLIENT_HQ',
      'OUTLET_MANAGER'
    )),
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT,
  password_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_tenant_id ON users (tenant_id);
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

-- 3. outlets (4 Bali zones + Activation Gate metadata)
CREATE TABLE IF NOT EXISTS outlets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  zone TEXT NOT NULL
    CHECK (zone IN ('DENPASAR', 'BADUNG_SEL', 'BADUNG_UT', 'GIANYAR')),
  status TEXT NOT NULL DEFAULT 'AUDIT'
    CHECK (status IN ('AUDIT', 'REMEDIATION', 'ACTIVE_RETAINER', 'SUSPENDED')),
  activated_at TIMESTAMPTZ,
  bast_document_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_outlets_tenant_id ON outlets (tenant_id);
CREATE INDEX IF NOT EXISTS idx_outlets_tenant_zone_status ON outlets (tenant_id, zone, status);

-- 4. assets (opaque cryptographically random QR token)
CREATE TABLE IF NOT EXISTS assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE RESTRICT,
  qr_token TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL
    CHECK (category IN ('PLUMBING', 'HVAC', 'ELECTRICAL', 'CIVIL')),
  name TEXT NOT NULL,
  health_status TEXT NOT NULL DEFAULT 'GREEN'
    CHECK (health_status IN ('RED', 'YELLOW', 'GREEN')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_assets_tenant_id ON assets (tenant_id);
CREATE INDEX IF NOT EXISTS idx_assets_outlet_id ON assets (outlet_id);

-- 5. audit_findings (Stage 1 initial audit findings — blocks Activation Gate while RED is OPEN)
CREATE TABLE IF NOT EXISTS audit_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE RESTRICT,
  asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE RESTRICT,
  severity TEXT NOT NULL
    CHECK (severity IN ('RED', 'YELLOW', 'GREEN')),
  rab_estimate_idr BIGINT NOT NULL DEFAULT 0 CHECK (rab_estimate_idr >= 0),
  status TEXT NOT NULL DEFAULT 'OPEN'
    CHECK (status IN ('OPEN', 'VERIFIED_CLOSED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_findings_tenant_id ON audit_findings (tenant_id);
CREATE INDEX IF NOT EXISTS idx_audit_findings_outlet_severity_status
  ON audit_findings (outlet_id, severity, status);
CREATE INDEX IF NOT EXISTS idx_audit_findings_asset_id ON audit_findings (asset_id);
