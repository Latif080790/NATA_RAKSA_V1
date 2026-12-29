# BLUEPRINT 5 LAPIS — Nata Raksa v2.1 (Audit-Hardened)

Arsitektur **Full-Stack TypeScript Modular Monolith** untuk pilot 8 outlet Bakmi Akiu (Bali, zona waktu WITA `Asia/Makassar`):

1. **Lapis 1 — Presentation & Offline PWA (`apps/web`, `packages/ui`):**
   - Vue 3 Composition API (`<script setup lang="ts">`), Pinia, TanStack Query & TanStack Table, Tailwind terikat ketat ke `docs/tokens.json` (WCAG 2.1 AA, Anti-AI-Slop lint gate).
   - Mobile Field PWA (`360px–430px`) dengan antrean mutasi lokal (`FieldOfflineQueue`, zero credential storage, hapus hanya setelah `200 OK`), target sentuh `>= 44px/48px`, dan *Split Completion*.
2. **Lapis 2 — Shared Domain Contracts (`packages/shared`):**
   - Satu sumber kebenaran Zod DTO, konstanta kontrak (`Rp1.500.000`, `Fee 20%`, `Alert 20%`, `Garansi 30/90 hari`), mesin SLA WITA deterministik, kalkulator RAB integer & retainer pro-rata.
3. **Lapis 3 — Modular Monolith API (`apps/api`, NestJS Fastify):**
   - 7 modul terisolasi: `tenants`, `onboarding`, `preventive`, `helpdesk`, `finance`, `field`, `reporting`.
   - Auth Argon2id + JWT Access 15 menit + Refresh cookie `HttpOnly; Secure; SameSite=Lax`, RBAC 6 peran ketat, Pino redaksi token/URL, dan Sentry hook.
4. **Lapis 4 — PostgreSQL 16+ Security & Financial Integrity (`apps/api/db/migrations`):**
   - 14 tabel bisnis dengan `ENABLE/FORCE ROW LEVEL SECURITY`, helper `withTenantTx` (`set_config(..., true)`), `SELECT ... FOR UPDATE` pada `wallet_accounts`, semua nominal `BIGINT`, dan trigger *append-only* pada `deposit_ledger_entries` & `work_order_clock_stops`.
5. **Lapis 5 — Asynchronous Delivery, Storage & Operations (`infra/`):**
   - Transactional Outbox + BullMQ Worker (4 momen WhatsApp Cloud API + fallback otomatis Email & Portal Inbox + DLQ Replay), S3/R2 bucket privat Pre-Signed URL 15 menit, serta backup harian terenkripsi AES-256 + *restore drill* (`RPO <= 24j`, `RTO <= 4j`).
