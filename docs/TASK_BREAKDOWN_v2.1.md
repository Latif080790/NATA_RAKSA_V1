# Task Breakdown Implementasi — Nata Raksa v2.1 (Audit-Hardened)

- **Target Pilot:** Bakmi Akiu — 8 Outlet Bali (`DENPASAR`, `BADUNG_SEL`, `BADUNG_UT`, `GIANYAR`)
- **Durasi:** 10 Minggu (Phase 0 s.d. Phase 8)
- **Granularitas Task:** Atomik (2–6 jam kerja / 1 PR terfokus / 1 sesi agent)
- **Agent Ruflo Aktif:** `planner`, `specification`, `pseudocode`, `architecture`, `refinement`, `tdd-london-swarm`, `production-validator`, `hierarchical-coordinator`, serta plugin `ruflo-testgen` dan `ruflo-browser`.

---

## Ringkasan Timeline & Distribusi Phase

| Phase | Jadwal | Fokus Utama | Jumlah Task |
|---|---|---|---:|
| **Phase 0** | Minggu 1 | Monorepo Setup, Design Tokens, CI 7 Gates, Base Auth & RLS Harness | 7 |
| **Phase 1** | Minggu 2 | Database Schema, RLS Policies, Append-Only Triggers, Seed & Tenants Module | 7 |
| **Phase 2** | Minggu 3 | Onboarding Module (Audit 4 Bidang, QR Opaque, Activation Gate 0 MERAH + BAST) | 6 |
| **Phase 3** | Minggu 4 | Preventive Maintenance Module (Kalender PM Zona Minggu 1–4, Retainer vs Korektif) | 5 |
| **Phase 4** | Minggu 5–6 | Helpdesk & SLA Engine (WITA, P1/P2/P3, Clock Stop Terotorisasi, Garansi 30/90 Hari) | 7 |
| **Phase 5** | Minggu 6–7 | Finance & Prepaid Wallet (Lock, Holds, Ledger, RAB Cost+20%, Magic Link, Anti Split-Ticket, Retainer) | 9 |
| **Phase 6** | Minggu 7–8 | Field Mobile PWA Offline (Dexie Queue, Kompresi <=400KB, QR, Split Completion, QC Review) | 8 |
| **Phase 7** | Minggu 8 | Reporting, Executive PDF & Notifications (WA 4 Momen + Fallback, Dashboard KPI & Wallet) | 7 |
| **Phase 8** | Minggu 9–10 | Hardening, NFR Verification, UAT 2 Outlet -> Rollout 8 Outlet & Deliverables | 8 |
| **Total** | **10 Minggu** | **End-to-End Pilot Production Ready** | **64** |

---

## Phase 0 (Minggu 1): Monorepo Setup, Design Tokens, CI 7 Gates, Base Auth & RLS Harness

| Status | Task ID | Judul Singkat & Jelas | Modul / Bab PRD | Deliverable / Acceptance Criteria (Terukur) | Agent Ruflo |
| :---: | :--- | :--- | :--- | :--- | :--- |
| [x] | **T0.1** | Inisialisasi Monorepo `pnpm` + Turborepo & TypeScript Strict | Bab 5.1, Bab 7.1, 7.3 | Struktur `apps/web`, `apps/api`, `packages/shared`, `packages/ui` terbangun; `tsconfig.base.json` (`strict: true`); `pnpm build` & `pnpm typecheck` sukses tanpa error. | `architecture` |
| [x] | **T0.2** | Setup `docs/tokens.json`, `DESIGN_SYSTEM.md` & Tailwind Preset | Bab 8.5, Bab 9.7, Bab 10.1–10.3 | Token warna WCAG AA (`#112221`, `#163A37`, `#B8571C`, `#D96B27`, `#F5F6F4`, `#5C6B66`), font `Plus Jakarta Sans` & `JetBrains Mono` (`tabular-nums`), radius & spasi 4px terikat ke Tailwind; 0 hex hardcoded. | `specification` |
| [x] | **T0.3** | Kunci Primitif Komponen Dasar di `packages/ui` & Aturan Anti-AI-Slop | Bab 7.1, Bab 10.1–10.2 | Komponen dasar (`Button`, `StatusPill`, `DataTable` TanStack, `Drawer`, `EmptyState`, `Skeleton`, `ConfirmModal`) memakai Lucide (`stroke-width: 1.5`); lint rule menolak gradasi, `backdrop-filter`, emoji UI, dan hex mentah. | `refinement` |
| [x] | **T0.4** | Bootstrap NestJS (Fastify), Zod Shared Validation, Pino & Sentry | Bab 5.1, Bab 7.3–7.4 | `apps/api` berjalan dengan Fastify adapter, Zod validation pipe dari `packages/shared`, Pino structured logger (redaksi token/Pre-Signed URL/password), Sentry hook, dan `/health` endpoint `< 50ms`. | `architecture` |
| [x] | **T0.5** | Setup Infrastruktur Lokal Docker (PG 16+, Redis, MinIO/S3, Caddy) | Bab 5.2, Bab 7.3–7.4 | `docker-compose.yml` lokal/staging menyala dengan PostgreSQL 16+ (role aplikasi non-owner tanpa `BYPASSRLS`), Redis, S3-compatible bucket privat, dan env template aman tanpa secret hardcoded. | `architecture` |
| [x] | **T0.6** | Implementasi Base Auth (Argon2id, JWT 15m, Refresh Cookie, RBAC 6 Peran) | Bab 2.1 (7), Bab 7.3 | Auth endpoint (`/auth/login`, `/auth/refresh`, `/auth/logout`) aktif; refresh token di cookie `HttpOnly; Secure; SameSite=Lax`; RBAC Guard menegakkan 6 peran (`OWNER_ADMIN` s.d. `OUTLET_MANAGER`); unit & integration test lulus. | `tdd-london-swarm` |
| [x] | **T0.7** | Bangun Helper Transaksi RLS Terpadu & Kerangka CI 7 Gates | Bab 5.1, Bab 7.4, Bab 8.2 | Helper DB `withTenantTx` (`BEGIN -> SET LOCAL app.current_tenant_id/user_id/role -> COMMIT`) terpasang untuk HTTP & BullMQ worker; GitHub Actions memuat 7 gate (Typecheck, Lint+Token, Unit, PG RLS/Ledger, OpenAPI, Playwright E2E/A11y, Security Audit). | `production-validator` |

---

## Phase 1 (Minggu 2): Database Schema, RLS Policies, Append-Only Triggers, Seed & Tenants Module

| Status | Task ID | Judul Singkat & Jelas | Modul / Bab PRD | Deliverable / Acceptance Criteria (Terukur) | Agent Ruflo |
| :---: | :--- | :--- | :--- | :--- | :--- |
| [x] | **T1.1** | Migrasi Tabel Core Multi-Tenant (`tenants`, `users`, `outlets`, `assets`, `audit_findings`) | Bab 6.1–6.2 | Migrasi SQL + skema ORM tercipta; seluruh tabel memiliki `tenant_id UUID NOT NULL` dan `created_at TIMESTAMPTZ`; `assets.qr_token` unik *opaque*; `BIGINT` untuk semua nominal uang. | `architecture` |
| [x] | **T1.2** | Migrasi Tabel Operasional, Finansial & Outbox (`work_orders` s.d. `outbox_events`) | Bab 6.1–6.2 | Tabel `work_orders`, `work_order_clock_stops`, `rab_quotes`, `approval_tokens`, `wallet_accounts`, `wallet_holds`, `deposit_ledger_entries`, `media_attachments`, dan `outbox_events` beserta constraint FK/UNIQUE tercipta. | `architecture` |
| [x] | **T1.3** | Terapkan Kebijakan PostgreSQL RLS & Trigger Append-Only Database | Bab 1.2, Bab 5.1, Bab 6.1, Bab 8.2 | Seluruh 14 tabel bisnis mengaktifkan `ENABLE/FORCE ROW LEVEL SECURITY`; trigger DB menolak keras `UPDATE`/`DELETE` pada `deposit_ledger_entries` dan `work_order_clock_stops`; uji isolasi Tenant A vs Tenant B lulus 100%. | `tdd-london-swarm` |
| [x] | **T1.4** | Layanan Private Object Storage S3/R2 & Pre-Signed URL 15 Menit | Bab 5.1, Bab 7.3, Bab 8.2 | Endpoint upload/download terotorisasi menghasilkan Pre-Signed URL TTL 15 menit terikat path `tenant_id/`; validasi MIME (`image/jpeg`, `image/png`, `application/pdf`) & batas ukuran berkas; URL tidak pernah tercatat di log Pino. | `refinement` |
| [x] | **T1.5** | Seed Data Pilot Bakmi Akiu (8 Outlet 4 Zona Bali) & 6 Fixture Peran | Bab 1.1, Bab 2.1 (1), Bab 3 | Script seed idempoten membuat tenant `Bakmi Akiu`, 8 outlet pada 4 zona (`DENPASAR`, `BADUNG_SEL`, `BADUNG_UT`, `GIANYAR`), kontrak baseline (`retainer`, `deposit 20jt`, `alert 20%`, `ambang 1.5jt`, `fee 20%`), dan user tiap peran. | `refinement` |
| [x] | **T1.6** | Backend API Modul `tenants` (Profil Klien, Outlet Zona, Kontrak Berversi) | Bab 2.1 (1), Bab 3 (`tenants`) | Endpoint CRUD `tenants`, `outlets`, dan `contract_config_jsonb` berversi dengan audit log `OWNER_ADMIN`; kontrak snapshot generator tersedia di `packages/shared`. | `tdd-london-swarm` |
| [x] | **T1.7** | Frontend Desktop Modul `tenants` (Manajemen Klien, Outlet & Parameter Kontrak) | Bab 3 (`tenants`), Bab 10.2–10.3 | Halaman manajemen tenant & outlet (`1280px+`) dengan pencarian, filter zona, status outlet pill, modal ubah kontrak dengan state `Loading/Empty/Error`; Playwright smoke test lulus. | `ruflo-browser` |

---

## Phase 2 (Minggu 3): Onboarding Module (Audit 4 Bidang, QR Opaque, Activation Gate 0 MERAH + BAST)

| Status | Task ID | Judul Singkat & Jelas | Modul / Bab PRD | Deliverable / Acceptance Criteria (Terukur) | Agent Ruflo |
| :---: | :--- | :--- | :--- | :--- | :--- |
| [x] | **T2.1** | Backend Register Aset & Generator Kode QR *Opaque* | Bab 2.1 (2), Bab 3 (`onboarding`), Bab 6.1 | Endpoint registrasi aset 4 kategori (`PLUMBING`, `HVAC`, `ELECTRICAL`, `CIVIL`); `qr_token` dibuat acak kriptografis (non-sekuensial, min 128-bit entropy); endpoint render batch stiker QR SVG/PDF siap cetak. | `tdd-london-swarm` |
| [x] | **T2.2** | Backend Audit 4 Bidang, Rapor Kesehatan & RAB Pembenahan Awal | Bab 2.1 (2), Bab 4.1, Bab 6.1 | Endpoint input temuan audit per aset (`severity: RED/YELLOW/GREEN`), lampiran foto bukti, `rab_estimate_idr`, serta pembuatan WO `REMEDIATION` dan kalkulasi agregat Rapor Kesehatan outlet. | `tdd-london-swarm` |
| [x] | **T2.3** | Backend Penyelesaian Temuan `MERAH`, Upload BAST & Activation Gate | Bab 2.1 (2), Bab 4.1, Bab 8.4 | Penutupan temuan `RED` wajib menyertakan foto `AFTER` dan verifikasi `TECHNICAL_PIC`; endpoint `POST /outlets/:id/activate` menolak transaksi (`422`) jika `red_findings_open > 0` atau `bast_signed == false`, lalu mengunci `activated_at` & status `ACTIVE_RETAINER`. | `production-validator` |
| [x] | **T2.4** | UI Desktop/Tablet Checklist Audit 4 Bidang & `QrLabelCard` | Bab 3 (`onboarding`), Bab 10.2 | Form `AuditChecklistForm`, pill `AssetHealthPill` (`MERAH`/`KUNING`/`HIJAU`), filter temuan, dan halaman cetak label QR (`QrLabelCard`) tanpa nested card; semua state wajib (`Loading`, `Empty`, error validasi) terimplementasi. | `refinement` |
| [x] | **T2.5** | UI `BastActivationGateBanner` & Alur Tanda Tangan Digital BAST | Bab 4.1, Bab 10.2–10.3 | Banner gerbang aktivasi menampilkan hitungan temuan `MERAH` tersisa; tombol aktivasi `ACTIVE_RETAINER` terkunci (*disabled* + tooltip alasan) selama `red_findings > 0`; kanvas TTD digital `OUTLET_MANAGER`/`CLIENT_HQ` terintegrasi upload privat. | `ruflo-browser` |
| [x] | **T2.6** | Integration & E2E Test Alur Onboarding -> Activation Gate (Tahap 1 -> 2) | Bab 4.1, Bab 7.4 | Tes otomatis memverifikasi skenario gagal aktivasi saat masih ada 1 temuan `MERAH`, sukses setelah ditutup + BAST ditandatangani, dan status outlet berubah ke `ACTIVE_RETAINER`. | `ruflo-testgen` |

---

## Phase 3 (Minggu 4): Preventive Maintenance Module (Kalender PM Zona Minggu 1–4, Retainer vs Korektif)

| Status | Task ID | Judul Singkat & Jelas | Modul / Bab PRD | Deliverable / Acceptance Criteria (Terukur) | Agent Ruflo |
| :---: | :--- | :--- | :--- | :--- | :--- |
| [x] | **T3.1** | Domain Rule & Auto-Generator Jadwal PM Zona Bulanan (Minggu 1–4) | Bab 2.1 (3), Bab 3 (`preventive`) | Scheduler idempoten menghasilkan WO tipe `PM` khusus outlet berstatus `ACTIVE_RETAINER` sesuai aturan zona (M1 Denpasar, M2 Badung Sel/Ut, M3 Gianyar, M4 follow-up); tidak pernah menduplikasi jadwal pada bulan yang sama. | `pseudocode` |
| [x] | **T3.2** | Backend API PM Checklist Retainer vs Pemisahan Temuan Korektif | Bab 2.1 (3), Bab 4.2, Bab 6.1 | Endpoint pengisian checklist PM (`< 3 jam, tanpa sparepart`); jika ditemukan kerusakan di luar cakupan retainer, sistem membuat WO `CORRECTIVE` terpisah dengan `parent_work_order_id` merujuk ke WO PM tanpa mencampur biaya retainer. | `tdd-london-swarm` |
| [x] | **T3.3** | Penugasan Teknisi & Monitoring Kepatuhan Jadwal PM per Outlet/Zona | Bab 2.1 (3), Bab 3 (`preventive`) | Endpoint penugasan 1 `TECHNICIAN` aktif per WO PM, reschedule dengan audit log, dan agregasi persentase PM selesai vs terlewat per zona/bulan. | `refinement` |
| [x] | **T3.4** | UI Desktop Kalender PM Zona & Detail Monitoring PM | Bab 3 (`preventive`), Bab 10.2–10.3 | Tampilan kalender/matriks PM Minggu 1–4 dengan filter zona (`DENPASAR`, `BADUNG_SEL`, `BADUNG_UT`, `GIANYAR`), status selesai/terjadwal, akses baca untuk `OUTLET_MANAGER`, dan state `Loading`/`Empty`. | `ruflo-browser` |
| [x] | **T3.5** | Unit & Integration Test Generator PM & Eskalasi Korektif | Bab 2.1 (3), Bab 7.4 | Tes memastikan outlet `AUDIT`/`REMEDIATION` tidak ikut ter-generate PM, idempoten saat cron dijalankan ulang, dan temuan butuh part otomatis memicu cabang `CORRECTIVE`. | `ruflo-testgen` |

---

## Phase 4 (Minggu 5–6): Helpdesk & SLA Engine (WITA, P1/P2/P3, Clock Stop Terotorisasi, Garansi 30/90 Hari)

| Status | Task ID | Judul Singkat & Jelas | Modul / Bab PRD | Deliverable / Acceptance Criteria (Terukur) | Agent Ruflo |
| :---: | :--- | :--- | :--- | :--- | :--- |
| [x] | **T4.1** | Mesin SLA Deterministik Zona Waktu WITA (`Asia/Makassar`) | Bab 2.1 (3), Bab 4.2, Bab 6.1 | Pure domain module di `packages/shared` menghitung `sla_due_at` berdasarkan zona outlet & prioritas (P1: 4j Denpasar/Badung Sel, 5j Gianyar/Badung Ut; P2: 4j konfirmasi / 48j selesai; P3: 24j konfirmasi / 3–5 hari kerja) menggunakan `rules_snapshot`. | `pseudocode` |
| [x] | **T4.2** | Backend Lapor Cepat QR / Manual + Snapshot Aturan Kontrak | Bab 2.1 (4), Bab 4.2, Bab 6.1 | Endpoint `POST /work-orders` menerima `client_operation_id` (idempoten), memvalidasi QR *opaque* atau fallback outlet+aset manual, menyematkan `rules_snapshot` JSONB, dan menolak pelaporan sebelum outlet aktif (kecuali mode audit). | `tdd-london-swarm` |
| [x] | **T4.3** | Backend Triase PIC, Penugasan 1 Teknisi & Penjadwalan *Night Work* | Bab 2.1 (4,7), Bab 4.2 | Endpoint triase untuk `TECHNICAL_PIC` mengubah/konfirmasi prioritas P1/P2/P3, menugaskan tepat 1 `TECHNICIAN` aktif, dan menandai slot *night work* untuk P2 tanpa mengganggu operasional restoran. | `refinement` |
| [x] | **T4.4** | Backend Clock Stop Terotorisasi (Append-Only, Anti-Backdate & Anti-Overlap) | Bab 2.1 (3), Bab 6.1, Bab 8.4 | Pengajuan teknisi (`PARTS_INDENT`, `ACCESS_PENDING`) tersimpan sebagai `PENDING_APPROVAL` dan tidak menghentikan timer sebelum `APPROVED` oleh PIC; sistem auto-pause hanya untuk `AWAITING_APPROVAL` RAB `> 1.5jt`; constraint menolak timestamp backdate dan interval overlap. | `tdd-london-swarm` |
| [x] | **T4.5** | Engine Deteksi & Validasi Garansi Retensi 30 / 90 Hari | Bab 2.1 (6), Bab 4.2, Bab 6.1 | Saat tiket baru dibuat pada `asset_id`, sistem otomatis mengecek WO selesai `<= 30 hari` (minor) atau `<= 90 hari` (instalasi/konstruksi) lalu menandai `WARRANTY_CANDIDATE`; PIC memvalidasi jadi `WARRANTY_CLAIM` dengan total tagihan klien `Rp0`. | `tdd-london-swarm` |
| [x] | **T4.6** | UI Desktop Helpdesk Queue, `QuickQrReportSheet` & `SlaCountdownBadge` | Bab 10.2–10.3 | Antrean tiket menampilkan `SlaCountdownBadge` (`JetBrains Mono tabular-nums` WITA), `WarrantyCandidateBanner`, dan hanya 1 aksi **"Tinjau"** per baris tabel; `QuickQrReportSheet` mendukung mode tanpa QR. | `ruflo-browser` |
| [x] | **T4.7** | UI `ClockStopApprovalModal` & Suite Test Boundary SLA/Garansi | Bab 2.1 (3,6), Bab 10.2 | Modal persetujuan jeda SLA untuk `TECHNICAL_PIC` menampilkan alasan, durasi, dan aksi Setujui/Tolak; test suite memverifikasi boundary hari ke-30/31 & 90/91, WITA DST-free math, dan anti-overlap Clock Stop. | `ruflo-testgen` |

---

## Phase 5 (Minggu 6–7): Finance & Prepaid Wallet (Lock, Holds, Ledger, RAB Cost+20%, Magic Link, Anti Split-Ticket, Retainer)

| Status | Task ID | Judul Singkat & Jelas | Modul / Bab PRD | Deliverable / Acceptance Criteria (Terukur) | Agent Ruflo |
| :---: | :--- | :--- | :--- | :--- | :--- |
| [x] | **T5.1** | Backend `wallet_accounts` Locking & `wallet_holds` Engine | Bab 2.1 (4), Bab 6.1, Bab 8.2 | Layanan transaksi finansial memakai `SELECT ... FOR UPDATE` pada `wallet_accounts`; invariant `available = posted_balance_idr - active_holds_idr >= 0`; ekspirasi/pelepasan hold atomik; seluruh nilai integer `BIGINT`. | `architecture` |
| [x] | **T5.2** | Backend RAB (`Cost + 20%`), Ambang `<=1.5jt vs >1.5jt` & `UNFUNDED_EMERGENCY` | Bab 2.1 (4), Bab 4.2, Bab 6.1 | Kalkulasi otomatis `fee_idr = 20% * subtotal_cost_idr`, `tax_idr = 0`, `total_final_idr`; jika `<= 1.5jt` cek saldo & buat `wallet_hold` langsung eksekusi; jika `> 1.5jt` buat `wallet_hold` + auto Clock Stop `AWAITING_APPROVAL`; jika P1 saldo kurang tandai `UNFUNDED_EMERGENCY` tanpa saldo minus. | `tdd-london-swarm` |
| [x] | **T5.3** | Engine Anti Split-Ticket (`parent_work_order_id` + Alert 7 Hari) | Bab 2.1 (4), Bab 6.1 | Pembuatan RAB memeriksa jumlah RAB pada `asset_id` yang sama dalam 7 hari kalender; jika `>= 2`, sistem memicu peringatan otomatis ke `TECHNICAL_PIC` & `OWNER_ADMIN` serta mencatat relasi `parent_work_order_id`. | `pseudocode` |
| [x] | **T5.4** | Magic Link Approval Aman (Token Hash 6 Jam, `GET` Preview vs `POST` Atomik) | Bab 2.1 (5), Bab 4.2, Bab 8.2 | Token kriptografis disimpan ter-hash (`token_hash` unik) terikat `(rab_id, tenant_id, action)`, TTL 6 jam, bisa diterbitkan ulang; `GET` hanya merender pratinjau tanpa mengubah state; `POST` memvalidasi ulang status + kecukupan saldo, mengonsumsi token sekali pakai, dan melanjutkan SLA. | `production-validator` |
| [x] | **T5.5** | Verifikasi Nota, Ledger Debit Append-Only, Reversal & Alert Saldo 20% | Bab 2.1 (4,7), Bab 4.2 (6), Bab 8.2 | `FINANCE` (berbeda dari pembuat RAB) memverifikasi nota (`receipt_object_key`), mengonsumsi `wallet_hold`, menulis debit ke `deposit_ledger_entries` dengan `idempotency_key` unik; fitur *reversal entry* & top-up tersedia; saldo `<= 20%` (`alert_threshold_idr`) menulis event outbox Low Balance. | `tdd-london-swarm` |
| [x] | **T5.6** | Engine Tagihan Retainer Bulanan Tanggal 1–5 (Pro-Rata per Outlet) | Bab 2.1 (2), Bab 3 (`finance`), Bab 4.1 | Kalkulator penagihan retainer bulanan membaca `activated_at` per outlet `ACTIVE_RETAINER` untuk menghitung nilai pro-rata bulan pertama dan tagihan penuh bulan berikutnya pada tanggal 1–5, dengan audit log faktur. | `pseudocode` |
| [x] | **T5.7** | UI Desktop `RabDetailDrawer`, `DepositLedgerTable` & `ReceiptVerifyPanel` | Bab 10.1–10.3 | `RabDetailDrawer` menjadi satu-satunya tempat tombol `Setujui RAB` (`#B8571C`) dengan rincian foto, `Cost+20%`, dan simulasi saldo Buku/Di-Hold/Tersedia; `DepositLedgerTable` `tabular-nums`; komponen finansial 100% tersembunyi dari `TECHNICIAN` & `OUTLET_MANAGER`. | `refinement` |
| [x] | **T5.8** | UI Halaman Publik `MagicLinkConfirmView` (Semua State Edge Case) | Bab 4.2, Bab 10.2–10.3 | Halaman menampilkan tenant, outlet, foto temuan, rincian RAB, estimasi sisa saldo, dan tombol `POST` konfirmasi eksplisit; menangani state `Link Expired`, `Already Consumed`, dan `Insufficient Balance` dengan pesan jelas. | `ruflo-browser` |
| [x] | **T5.9** | Concurrency & Security Test Wallet Lock, Idempotency & Magic Link | Bab 1.2, Bab 7.4, Bab 8.2 | Uji paralel (`Promise.all`) membuktikan 2 klik `POST` Magic Link atau 2 RAB bersamaan pada saldo tipis tidak pernah menghasilkan saldo negatif atau double-debit. | `ruflo-testgen` |

---

## Phase 6 (Minggu 7–8): Field Mobile PWA Offline (IndexedDB/Dexie, Kompresi <=400KB, QR, Split Completion, QC Review)

| Status | Task ID | Judul Singkat & Jelas | Modul / Bab PRD | Deliverable / Acceptance Criteria (Terukur) | Agent Ruflo |
| :---: | :--- | :--- | :--- | :--- | :--- |
| [x] | **T6.1** | Konfigurasi Vite PWA + Workbox & Skema Dexie.js Offline Queue | Bab 7.2, Bab 8.3 | App shell & aset statis ter-cache Workbox; IndexedDB (`Dexie.js`) menyimpan WO milik teknisi aktif & tabel antrean mutasi (`draft_local -> queued -> uploading -> uploaded -> acknowledged / failed_retryable`); verifikasi 0 refresh token di IndexedDB. | `architecture` |
| [x] | **T6.2** | Layanan Kompresi Foto Client-Side (`<= 400 KB`) & SHA-256 Upload Idempoten | Bab 7.2, Bab 8.1 | Wrapper `browser-image-compression` menekan foto ke `<= 400 KB` (sisi terpanjang maks 1600px), menghitung `sha256_hash` + `media_upload_id` unik, dan mengirim ke Pre-Signed URL tanpa duplikasi saat retry. | `refinement` |
| [x] | **T6.3** | Komponen Scanner QR *Opaque* (`BarcodeDetector`/`html5-qrcode`) + Fallback Manual | Bab 2.1 (4), Bab 7.2, Bab 10.3 | Scan QR aset membuka detail aset/lapor cepat; jika izin kamera ditolak atau QR rusak/buram, pengguna langsung diarahkan ke fallback pilih outlet + aset manual tanpa buntu. | `refinement` |
| [x] | **T6.4** | Mobile Field PWA Shell (Header 52px, Bottom Nav 60px, Target Sentuh >=48px) | Bab 8.5, Bab 10.3 | Layout mobile `360px–430px` 1 kolom dengan bottom nav 4 tab (`Tugas`, `PM`, `Scan QR`, `Akun`); semua kontrol interaktif `>= 44×44 px` dan CTA utama lapangan `>= 48×48 px`; komponen finansial tidak dirender. | `ruflo-browser` |
| [x] | **T6.5** | UI `BeforeAfterPhotoPicker`, Checklist Lapangan & Form `Ajukan Jeda SLA` | Bab 7.2, Bab 10.2 | Teknisi dapat mengambil foto `BEFORE`/`DURING`/`AFTER`, mengisi checklist offline, dan menekan **"Ajukan Jeda SLA"** dengan alasan wajib (`PARTS_INDENT`/`ACCESS_PENDING`) yang berstatus `PENDING_APPROVAL`. | `refinement` |
| [x] | **T6.6** | Implementasi `SplitCompletionBar` ("Selesai Kerjakan" vs "Minta TTD Outlet") | Bab 4.2 (5), Bab 10.2–10.3 | Tombol **"Selesai Kerjakan (Simpan Bukti)"** mengunci bukti kerja ke antrean sync tanpa menunggu manajer; langkah **"Minta TTD Outlet"** terpisah dengan dukungan state `Signature Deferred / Refused`. | `tdd-london-swarm` |
| [x] | **T6.7** | UI `OfflineQueueStatusBar` & Resilience State (Retry, Storage Low, Kill/Restart) | Bab 7.2, Bab 8.3, Bab 10.2–10.3 | Bar status menampilkan jumlah item tertunda, waktu sync terakhir, tombol **"Coba Kirim Ulang"**, peringatan `Storage Low`, serta mempertahankan antrean setelah tab ditutup paksa hingga server mengembalikan `200 OK`. | `ruflo-browser` |
| [x] | **T6.8** | Backend & UI Alur QC Review oleh `TECHNICAL_PIC` Sebelum Penutupan WO | Bab 2.1 (7), Bab 3 (`field`), Bab 4.2 | Setelah bukti lapangan terkirim, WO masuk status `PENDING_QC`; `TECHNICAL_PIC` memeriksa kelengkapan foto *before–after* & checklist untuk menyetujui penutupan atau mengembalikan revisi ke teknisi. | `tdd-london-swarm` |

---

## Phase 7 (Minggu 8): Reporting, Executive PDF & Notifications (WA 4 Momen + Fallback, Dashboard KPI & Wallet)

| Status | Task ID | Judul Singkat & Jelas | Modul / Bab PRD | Deliverable / Acceptance Criteria (Terukur) | Agent Ruflo |
| :---: | :--- | :--- | :--- | :--- | :--- |
| [x] | **T7.1** | Transactional Outbox Worker (BullMQ, Backoff + Jitter, Dedupe, DLQ & Replay) | Bab 5.1, Bab 7.3 | Worker mengonsumsi `outbox_events` memakai `withTenantTx`, mendukung retry *exponential backoff + jitter*, mencegah pengiriman ganda via `idempotency_key`, memindahkan gagal permanen ke `DLQ`, dan menyediakan endpoint replay admin. | `architecture` |
| [x] | **T7.2** | Integrasi WhatsApp Cloud API (4 Momen Kunci) + Fallback Email & Portal Inbox | Bab 3 (`reporting`), Bab 7.4 | Notifikasi otomatis untuk 4 momen (Tiket P1/P2, Magic Link RAB `> 1.5jt`, Alert Deposit `<= 20%`, Laporan Bulanan) terkirim via WA Cloud API; kegagalan WA otomatis fallback ke Email (Resend/SMTP) + inbox portal web. | `tdd-london-swarm` |
| [x] | **T7.3** | Query Agregasi Dashboard KPI, SLA WITA & Kesehatan Aset (Terindeks, Tanpa CQRS) | Bab 5.1, Bab 6.1, Bab 8.1 | Endpoint analitik membaca tabel terindeks PostgreSQL (tanpa Materialized View/CQRS) untuk metrik kepatuhan SLA, distribusi `MERAH/KUNING/HIJAU`, dan ringkasan `WalletBalanceBreakdown` dengan latensi p95 `<= 500 ms`. | `pseudocode` |
| [x] | **T7.4** | Generator PDF Laporan Eksekutif Bulanan + Rekap Mutasi & Lampiran Nota | Bab 3 (`reporting`), Bab 8.1 | Layanan render PDF menghasilkan Laporan Eksekutif Bulanan (skor kesehatan 8 outlet, kepatuhan SLA di luar Clock Stop sah, rincian mutasi deposit & tautan nota) dengan p95 generasi `<= 3 detik` dan tersimpan di S3/R2 privat. | `refinement` |
| [x] | **T7.5** | UI Dashboard Eksekutif (`KpiMetricStrip`, `WalletBalanceBreakdown`, `OutletHealthTable`) | Bab 10.1–10.3 | Maksimal 4 kartu KPI datar tanpa nested card, chart SVG/Chart.js flat tanpa gradasi, 1 CTA primer `#B8571C` di header, serta `OutletHealthTable` dengan search, filter zona/status, dan pagination. | `ruflo-browser` |
| [x] | **T7.6** | UI Portal Inbox Notifikasi, Rekap Mutasi Deposit & Unduh Laporan Bulanan | Bab 3 (`reporting`), Bab 4.2 | Halaman khusus `CLIENT_HQ` & `FINANCE` untuk melihat histori notifikasi fallback, memfilter mutasi deposit + mengunduh nota lewat Pre-Signed URL 15 menit, dan mengunduh PDF Laporan Bulanan. | `refinement` |
| [x] | **T7.7** | Integration Test Outbox Fallback WA->Email->Portal & Perf Check PDF `<= 3s` | Bab 7.4, Bab 8.1 | Tes simulasi error gateway WhatsApp memverifikasi fallback otomatis ke Email & Portal tanpa duplikasi; benchmark generasi PDF 8 outlet mencatat p95 `<= 3000 ms`. | `ruflo-testgen` |

---

## Phase 8 (Minggu 9–10): Hardening, NFR Verification, UAT 2 Outlet -> Rollout 8 Outlet & Deliverables

| Status | Task ID | Judul Singkat & Jelas | Modul / Bab PRD | Deliverable / Acceptance Criteria (Terukur) | Agent Ruflo |
| :---: | :--- | :--- | :--- | :--- | :--- |
| [x] | **T8.1** | Audit Keamanan Penuh: RLS Pool Reuse, Worker Isolation & Secret/Log Scrub | Bab 1.2, Bab 7.4, Bab 8.2 | Uji penetrasi internal & CI check memastikan 0 kebocoran lintas tenant saat reuse koneksi PG, 0 token/Pre-Signed URL di log Pino/Sentry, rate-limit aktif, dan 0 temuan high/critical pada `pnpm audit`. | `production-validator` |
| [x] | **T8.2** | Audit Aksesibilitas WCAG 2.1 AA (`#B8571C`/`#5C6B66`) & Playwright 1280px / 360px | Bab 8.5, Bab 10.3 | Playwright + `axe-core` lulus 0 violation di Desktop `1280×800` dan Mobile `360×800`; verifikasi kontras >= 4.5:1, navigasi keyboard fokus ring `#163A37`, target sentuh `>= 44px/48px`, dan seluruh 11 mandatory UI states. | `ruflo-browser` |
| [x] | **T8.3** | Uji Performa & Offline Resilience (API `<=500ms`, QR `<=30s`, Kill/Restart Queue) | Bab 8.1, Bab 8.3 | Uji beban API transaksional p95 `<= 500 ms`; simulasi HP Android 4G lemah dari scan QR hingga tiket lokal tampil median `<= 30 detik`; antrean IndexedDB aman setelah tab di-kill paksa. | `ruflo-testgen` |
| [x] | **T8.4** | Simulasi Backup Harian Terenkripsi & Restore Drill ke Staging (RPO/RTO) | Bab 8.3 | Minimal 1 latihan restore DB + verifikasi media ke staging berhasil dengan RTO `<= 4 jam`, RPO `<= 24 jam`, dan selisih rekonsiliasi saldo `deposit_ledger_entries` = **Rp0**. | `production-validator` |
| [x] | **T8.5** | Paket Dokumentasi Teknis & Kontrak API (OpenAPI 3.1 + `BLUEPRINT_5_LAPIS.md` + ADR) | Bab 9.2, Bab 9.4 | Spesifikasi OpenAPI 3.1 ter-generate otomatis dari `packages/shared` (sinkron dengan CI gate), `BLUEPRINT_5_LAPIS.md` v2.1, dan ADR di `docs/adr/` (RLS wrapper, wallet locks, offline sync contract) selesai. | `specification` |
| [x] | **T8.6** | Paket Dokumentasi Operasional (User Manual 3 Peran, Admin Guide, SOP & Training) | Bab 9.1, Bab 9.3, Bab 9.5–9.6 | User Manual bergambar (Kepala Outlet, Manajemen Klien, Teknisi), Admin Guide (`OWNER_ADMIN` & `FINANCE`), 3 SOP Fallback (`UNFUNDED_EMERGENCY`, WA down, HP rusak), serta deck praktik 60 menit & materi video 3 menit siap. | `planner` |
| [ ] | **T8.7** | Pelaksanaan UAT 2 Outlet Bakmi Akiu (Minggu 9) & Triage Perbaikan *(Checklist siap di `docs/UAT_AND_ROLLOUT_CHECKLIST.md`)* | Bab 1.2, Bab 9.6 | Sesi training & UAT end-to-end (Audit -> Activation Gate -> PM -> Helpdesk P1/P2 + Magic Link -> PWA Offline -> Laporan) pada 2 outlet pilot; seluruh bug blocker/major ditutup dan disetujui PO. | `hierarchical-coordinator` |
| [ ] | **T8.8** | Go-Live Rollout Bertahap ke 8 Outlet Bali (Minggu 10) & Handover Monitoring *(Playbook siap di `docs/UAT_AND_ROLLOUT_CHECKLIST.md`)* | Bab 1.2, Bab 8.3–8.4 | Aktivasi seluruh 8 outlet Denpasar, Badung & Gianyar berjalan lancar; baseline metrik SLA 30 hari, sentry alerts, backup terjadwal, dan rekonsiliasi wallet Rp0 terverifikasi di produksi. | `hierarchical-coordinator` |

---

## Ringkasan Jalur Kritis (Critical Path)

1. **Minggu 1–2 (`T0.1–T0.7` -> `T1.1–T1.5`):** Kunci pondasi Monorepo, Token UI, CI 7 Gates, RLS transaction wrapper, serta schema + trigger *append-only* sebelum menulis fitur bisnis apa pun.
2. **Minggu 3–4 (`T2.1–T2.6` -> `T3.1–T3.5`):** Activation Gate `0 MERAH + BAST` menjadi prasyarat keras agar outlet berstatus `ACTIVE_RETAINER` dan masuk generator PM zona.
3. **Minggu 5–7 (`T4.1–T4.7` & `T5.1–T5.9`):** Mesin SLA WITA + Clock Stop berjalan paralel/berintegrasi langsung dengan Wallet Lock, Magic Link 6 jam, dan verifikasi nota Finance.
4. **Minggu 7–8 (`T6.1–T6.8` & `T7.1–T7.7`):** PWA Offline-First dan Outbox Worker (WA 4 Momen + PDF) menyatukan pengalaman teknisi lapangan dan pelaporan eksekutif `CLIENT_HQ`.
5. **Minggu 9–10 (`T8.1–T8.8`):** Verifikasi NFR keras (Concurrency, WCAG AA, Restore Drill) mendahului UAT 2 outlet sebelum ekspansi ke seluruh 8 outlet Bakmi Akiu.
