-- Nata Raksa v2.1 — Deposit Ledger Reconciliation Query (T8.4)
-- Returns 0 rows when every tenant's wallet_accounts.posted_balance_idr matches
-- the append-only sum of CREDIT minus DEBIT in deposit_ledger_entries (drift = Rp0).
SELECT
  w.tenant_id,
  w.posted_balance_idr,
  COALESCE(
    SUM(CASE WHEN l.direction = 'CREDIT' THEN l.amount_idr ELSE -l.amount_idr END),
    0
  ) AS ledger_computed_idr,
  w.posted_balance_idr - COALESCE(
    SUM(CASE WHEN l.direction = 'CREDIT' THEN l.amount_idr ELSE -l.amount_idr END),
    0
  ) AS drift_idr
FROM wallet_accounts w
LEFT JOIN deposit_ledger_entries l ON l.wallet_account_id = w.id
GROUP BY w.id, w.tenant_id, w.posted_balance_idr
HAVING w.posted_balance_idr <> COALESCE(
  SUM(CASE WHEN l.direction = 'CREDIT' THEN l.amount_idr ELSE -l.amount_idr END),
  0
);
