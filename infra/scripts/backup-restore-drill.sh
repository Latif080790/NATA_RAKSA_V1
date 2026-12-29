#!/usr/bin/env bash
# Nata Raksa v2.1 — Daily Encrypted Backup & Staging Restore Drill (T8.4)
# Target NFR (PRD Bab 8.3): RPO <= 24 jam, RTO <= 4 jam, Ledger Drift = Rp0
set -euo pipefail

: "${DATABASE_ADMIN_URL:?Set DATABASE_ADMIN_URL}"
: "${STAGING_DATABASE_URL:?Set STAGING_DATABASE_URL}"
: "${BACKUP_ENCRYPTION_KEY:?Set BACKUP_ENCRYPTION_KEY (min 32 chars)}"

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_DIR="${BACKUP_DIR:-./backups}"
mkdir -p "$OUT_DIR"
ENC_FILE="$OUT_DIR/nata_raksa_${STAMP}.dump.enc"

echo "[1/4] Taking compressed PostgreSQL backup (RPO <= 24h)..."
pg_dump --format=custom --no-owner --dbname="$DATABASE_ADMIN_URL" \
  | openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:BACKUP_ENCRYPTION_KEY -out "$ENC_FILE"

echo "[2/4] Decrypting & restoring into staging database (RTO <= 4h drill)..."
START_TS=$(date +%s)
openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_ENCRYPTION_KEY -in "$ENC_FILE" \
  | pg_restore --clean --if-exists --no-owner --dbname="$STAGING_DATABASE_URL"

echo "[3/4] Running Rp0 ledger reconciliation check on staging..."
DRIFT_ROWS=$(psql "$STAGING_DATABASE_URL" -Atf infra/scripts/reconcile-ledger.sql)
if [ -n "$DRIFT_ROWS" ]; then
  echo "CRITICAL: Ledger drift detected after restore!"
  echo "$DRIFT_ROWS"
  exit 1
fi

END_TS=$(date +%s)
echo "[4/4] Restore drill PASSED in $((END_TS - START_TS))s — Ledger drift = Rp0."
