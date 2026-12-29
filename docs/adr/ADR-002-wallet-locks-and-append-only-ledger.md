# ADR-002: Wallet Account Locking, Holds & Append-Only Deposit Ledger

- **Status:** Accepted
- **Date:** 2026-12-29
- **Context:** Persetujuan RAB bersamaan (mis. *double-click* Magic Link atau dua RAB paralel pada saldo tipis) berisiko *double-debit* dan saldo negatif.
- **Decision:**
  1. Seluruh nominal uang disimpan sebagai `BIGINT` IDR (dilarang `FLOAT`).
  2. Setiap mutasi saldo mengunci baris `wallet_accounts` (`SELECT ... FOR UPDATE` / `withWalletLock`) dan menjaga invariant `available = posted_balance_idr - active_holds_idr >= 0`.
  3. P1 saat saldo kurang ditandai `UNFUNDED_EMERGENCY` tanpa saldo negatif otomatis.
  4. `deposit_ledger_entries` dilindungi trigger `BEFORE UPDATE OR DELETE` (*append-only*), debit wajib `idempotency_key` unik dan *Separation of Duties*, dan koreksi hanya lewat `REVERSAL` entry.
- **Consequences:** Rekonsiliasi saldo selalu tepat **Rp0 drift** dan jejak audit tidak dapat dimanipulasi.
