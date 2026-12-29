# Product Requirements Document (PRD) Detail — Nata Raksa v2.1 (Audit-Hardened)

## Metadata Dokumen

| Atribut | Nilai |
|---|---|
| **Nama Produk** | Nata Raksa v2 — Multi-Tenant Facility Management & Technical Partner Platform |
| **Versi Dokumen** | `v2.1.0` (Audit-Hardened Pilot Specification — Mengintegrasikan Revisi Red-Team `NR-V2-001`) |
| **Tanggal Efektif** | 29 Desember 2026 |
| **Status** | Ready for Phase 0 Implementation (Baseline Pilot Bakmi Akiu — 8 Outlet Bali) |
| **PIC / Product Owner** | Moch. Latif Prasetya, ST — PT. Homa Nata Sarwatatas (Nata Raksa) |
| **Zona Waktu Operasional** | WITA (`Asia/Makassar`, UTC+8) |
| **Cakupan Fase 1 (Pilot)** | Sektor F&B — Bakmi Akiu (8 Outlet: Denpasar, Badung, Gianyar). Ekspansi 6 industri lain dijadwalkan pada Fase 2 setelah pilot stabil. |

## 1. Overview

### 1.1 Executive Summary

- **Masalah Utama:**
  Pemilik usaha multi-outlet (seperti jaringan restoran Bakmi Akiu dengan 8 cabang di Denpasar, Badung, dan Gianyar) menghadapi dilema biaya dan kontrol operasional. Merekrut tim teknisi internal tetap (1 Supervisor + 2 Teknisi) membutuhkan biaya Rp16.000.000–Rp22.000.000/bulan belum termasuk lembur, pengadaan suku cadang, dan kendali mutu. Di sisi lain, koordinasi vendor teknis melalui WhatsApp dan Excel manual menyebabkan riwayat aset hilang, sengketa SLA karena jeda kerja (*Clock Stop*) tidak tercatat, keterlambatan persetujuan biaya perbaikan, serta selisih pencatatan saldo deposit perbaikan.
- **Solusi Platform:**
  **Nata Raksa v2.1** adalah platform web dan PWA lapangan berbasis **Full-Stack TypeScript Modular Monolith** yang mendigitalisasi secara menyeluruh 4 tahap kerja sama *Technical Partner*: (1) Audit Teknis Awal & Register Aset QR, (2) Pembenahan Awal & Gerbang Aktivasi BAST, (3) *Preventive Maintenance* (PM) Rutin Berbasis Zona, dan (4) Helpdesk 1 Pintu, *Night Work*, serta Dompet Deposit Prabayar (*Prepaid Wallet*).
- **Nilai Tambah & Kontrol:**
  Seluruh aturan kontrak kritis—gerbang aktivasi temuan `MERAH`, formula `Cost + Fee 20%`, ambang persetujuan `<= Rp1.500.000` vs `> Rp1.500.000`, kunci saldo deposit (*wallet holds* + *append-only ledger*), deteksi garansi retensi 30/90 hari, dan *Clock Stop* terotorisasi—ditegakkan langsung di lapisan domain dan database PostgreSQL, bukan sekadar kesepakatan manual.

### 1.2 Tujuan Utama / Objectives

- **Mitigasi Risiko:**
  - Menghilangkan 100% kebocoran data lintas klien melalui PostgreSQL *Row-Level Security* (RLS) pada jalur HTTP API maupun background worker.
  - Mencegah *double-debit*, saldo minus tak terkendali, dan *race condition* persetujuan RAB melalui `wallet_accounts` lockable, `wallet_holds`, dan `idempotency_key` unik.
  - Mencegah manipulasi SLA di lapangan dengan memisahkan pengajuan jeda teknisi (`PENDING_APPROVAL`) dari persetujuan PIC.
- **Target Bisnis (Pilot Fase 1 — Bakmi Akiu):**
  - Menjalankan operasional end-to-end pada 2 outlet UAT (Minggu 9) lalu bertahap ke seluruh 8 outlet (Minggu 10) dalam jadwal realistis **8–10 minggu**.
  - Target usulan operasional *(dikalibrasi setelah baseline 30 hari)*: kepatuhan SLA >= 95% (di luar *Clock Stop* sah), median waktu persetujuan RAB `> Rp1,5 jt` via Magic Link < 2 jam, dan 100% Work Order lapangan memiliki foto *before–after* serta checklist digital.
- **Integritas Data:**
  - Selisih rekonsiliasi saldo deposit = **0 Rupiah** (seluruh angka uang dalam integer `BIGINT` IDR, tanpa `FLOAT`).
  - Setiap tiket, Work Order, dan RAB menyimpan `rules_snapshot` (JSONB) dari parameter kontrak saat dibuat sehingga perubahan kontrak di masa depan tidak merusak histori pekerjaan lama.

## 2. Requirements (Kebutuhan Sistem)

### 2.1 Kebutuhan Fungsional Wajib (Pilot P0 & P1)

1. **Manajemen Multi-Tenant & Kontrak Berversi:** Mendukung isolasi penuh per klien (*tenant*), konfigurasi outlet per zona Bali (`DENPASAR`, `BADUNG_SEL`, `BADUNG_UT`, `GIANYAR`), serta penyimpanan parameter kontrak (`retainer_per_outlet_idr`, `deposit_initial_idr`, `deposit_alert_pct`, `approval_threshold_idr`, `fee_pct`) yang di-snapshot ke setiap transaksi.
2. **Siklus Hidup 4 Tahap & Gerbang Aktivasi per Outlet:**
   - **Tahap 1 (Audit Awal — Rp1.000.000/outlet):** Inspeksi 4 bidang (*Plumbing & Grease Trap, HVAC/AC & Exhaust, Elektrikal, Sipil & Gedung*) menghasilkan Rapor Kesehatan (`MERAH`, `KUNING`, `HIJAU`), Register Aset berkode QR *opaque* (acak, non-sekuensial), dan RAB pembenahan awal.
   - **Tahap 2 (Activation Gate per Outlet):** Outlet hanya dapat berubah status ke `ACTIVE_RETAINER` jika **0 temuan `MERAH`** tersisa dan dokumen **BAST Kondisi Normal** telah ditandatangani (mendukung aktivasi bertahap pro-rata per outlet atau serentak).
   - **Tahap 3 (PM Berbasis Zona):** Penjadwalan rutin bulanan (Minggu 1 Denpasar, Minggu 2 Badung, Minggu 3 Gianyar, Minggu 4 *follow-up* & laporan) dengan pemisahan tegas pekerjaan Retainer (`< 3 jam, tanpa sparepart`) vs Korektif terpisah.
   - **Tahap 4 (Helpdesk 1 Pintu & Night Work):** Pelaporan cepat via scan QR (target median <= 30 detik sampai tercatat lokal, dengan fallback tanpa QR), penugasan teknisi, penjadwalan *night work*, QC PIC, dan Laporan Eksekutif Bulanan.
3. **Mesin SLA Deterministik & Clock Stop Terotorisasi:**
   - Target SLA berupa angka tunggal deterministik per zona (WITA):
     - **P1 Emergency:** Respon maks **4 jam** (Denpasar & Badung Sel.) / **5 jam** (Gianyar & Badung Ut.); target selesai hari yang sama.
     - **P2 Urgent:** Konfirmasi maks **4 jam**; target selesai maks **48 jam** (*night work*).
     - **P3 Normal:** Konfirmasi maks **24 jam**; target selesai **3–5 hari kerja** atau digabung jadwal PM zona.
   - **Clock Stop:** Dicatat sebagai event *append-only* (`AWAITING_APPROVAL`, `PARTS_INDENT`, `ACCESS_PENDING`). Pengajuan dari teknisi berstatus `PENDING_APPROVAL` sampai disetujui PIC; sistem otomatis menjeda hanya saat RAB `> Rp1.500.000` menunggu persetujuan klien. Dilarang *backdate* dan *overlap*.
4. **Dompet Deposit, Wallet Holds & Ambang Persetujuan Seragam:**
   - **Ambang Tunggal:** `total_final_idr <= Rp1.500.000` (eksekusi cepat hari yang sama & potong deposit setelah nota terverifikasi) vs `total_final_idr > Rp1.500.000` (wajib persetujuan tertulis manajemen klien).
   - **Breakdown RAB:** `subtotal_cost_idr`, `fee_idr` (20% dari cost), `tax_idr` (default `0` sampai format PPN/PPh dikonfirmasi akuntan), `total_final_idr`.
   - **Anti Split-Ticket:** Mendukung `parent_work_order_id` dan peringatan otomatis ke PIC jika terdapat >= 2 RAB pada aset yang sama dalam 7 hari kalender.
   - **Wallet Holds & Ledger:** Saat RAB menunggu persetujuan atau dieksekusi, sistem mengunci baris `wallet_accounts` dan membuat `wallet_holds` (`available = posted_balance - active_holds`). Debit ke `deposit_ledger_entries` wajib membawa `idempotency_key` dan `receipt_object_key` terverifikasi; koreksi hanya via *reversal entry*.
   - **P1 Saat Saldo Kurang:** Tidak ada saldo negatif otomatis; tiket ditandai `UNFUNDED_EMERGENCY` dengan eskalasi manual ke manajemen klien.
5. **Magic Link Approval Aman:** Token acak kriptografis disimpan dalam bentuk hash di server, terikat pada `(rab_id, tenant_id, action)`, masa berlaku singkat (**6 jam**, dapat diterbitkan ulang), sekali pakai atomik. `GET` hanya menampilkan pratinjau rincian RAB, sisa saldo, dan foto temuan; persetujuan hanya sah melalui `POST` konfirmasi eksplisit yang memvalidasi ulang status RAB dan kecukupan saldo.
6. **Garansi Retensi 30/90 Hari:** Sistem menandai tiket baru pada `asset_id` yang memiliki riwayat selesai dalam 30 hari (perbaikan minor) atau 90 hari (instalasi/konstruksi ulang) sebagai `WARRANTY_CANDIDATE`. Setelah divalidasi PIC menjadi `WARRANTY_CLAIM`, biaya ke klien otomatis `Rp0`.
7. **Matriks 6 Peran (RBAC Ketat):**
   - `OWNER_ADMIN`: Akses penuh lintas tenant (dengan audit log eksplisit), manajemen kontrak, override, rekonsiliasi.
   - `TECHNICAL_PIC`: Audit, penjadwalan PM, triase tiket, penyusunan RAB, verifikasi *Clock Stop* & garansi, QC, penerbitan BAST & laporan.
   - `TECHNICIAN`: Hanya melihat Work Order yang ditugaskan kepadanya (1 WO = 1 teknisi aktif), checklist offline, foto *before–after*, pengajuan jeda SLA. **Tidak melihat data finansial/approval.**
   - `FINANCE`: Verifikasi nota belanja (pemisahan tugas dari penginput belanja), posting top-up deposit, penagihan retainer pro-rata/bulanan, rekonsiliasi ledger.
   - `CLIENT_HQ`: Dashboard multi-outlet tenant sendiri, review & approval RAB `> Rp1,5 jt`, pantau saldo (Buku / Di-Hold / Tersedia), unduh laporan bulanan.
   - `OUTLET_MANAGER`: Buat tiket untuk outlet sendiri, pantau jadwal PM & kedatangan teknisi, berikan tanda tangan digital penyelesaian lapangan.

### 2.2 Batasan Scope Pilot (Explicitly Deferred ke Fase 2)

- Template kepatuhan 6 industri selain F&B (vila, klinik cold-chain, ritel, kantor, gym/spa, laundry/gudang).
- Native mobile shell Capacitor, *background push sync* OS, dan Dark Mode khusus *night work*.
- Materialized Views / CQRS, OpenTelemetry distributed tracing penuh, virtualisasi tabel 50+ outlet, dan modul payroll/cost-center freelancer.

## 3. Core Features (Daftar Modul & Submodul)

| No | Modul | Submodul Utama | Akses Peran Utama |
|---|---|---|---|
| 1 | **`tenants`** | Profil Klien, Manajemen Outlet & Zona Bali, Parameter Kontrak Berversi, Konfigurasi Template F&B | `OWNER_ADMIN`, `TECHNICAL_PIC` |
| 2 | **`onboarding`** | Audit 4 Bidang (Checklist & Foto), Rapor Kesehatan (`MERAH`/`KUNING`/`HIJAU`), Register Aset & Generator QR *Opaque*, RAB Pembenahan Awal, BAST & Activation Gate per Outlet | `TECHNICAL_PIC`, `CLIENT_HQ`, `OUTLET_MANAGER` |
| 3 | **`preventive`** | Kalender PM Zona (Minggu 1–4), Auto-Generate Jadwal Bulanan, Checklist PM Retainer vs Temuan Korektif, Monitoring Penyelesaian PM | `TECHNICAL_PIC`, `TECHNICIAN`, `OUTLET_MANAGER` |
| 4 | **`helpdesk`** | Lapor Cepat via QR / Tanpa QR, Triase Prioritas (P1/P2/P3), Mesin SLA Deterministik (WITA), Pengajuan & Persetujuan Clock Stop, Deteksi & Validasi Garansi 30/90 Hari | `OUTLET_MANAGER`, `TECHNICAL_PIC`, `CLIENT_HQ` |
| 5 | **`field`** | Mode PWA Teknisi (1-Tangan), Antrean Offline IndexedDB (`client_operation_id`), Kompresi Foto Lokal, Pemisahan Aksi "Selesai Kerjakan" vs "Minta TTD Outlet", QC Review PIC | `TECHNICIAN`, `TECHNICAL_PIC`, `OUTLET_MANAGER` |
| 6 | **`finance`** | Wallet Accounts (Buku/Hold/Tersedia), Append-Only Deposit Ledger, Penyusunan RAB (`Cost + 20%`), Magic Link Approval (`> Rp1,5 jt`), Verifikasi Nota & Reversal, Tagihan Retainer Tgl 1–5 (Pro-Rata per Outlet) | `FINANCE`, `OWNER_ADMIN`, `CLIENT_HQ`, `TECHNICAL_PIC` |
| 7 | **`reporting`** | Dashboard Kesehatan Aset & Kepatuhan SLA, Rekap Mutasi Deposit + Lampiran Nota, Generator PDF Laporan Eksekutif Bulanan, Notifikasi WhatsApp (4 Momen + Fallback Portal/Email) | `OWNER_ADMIN`, `TECHNICAL_PIC`, `CLIENT_HQ`, `FINANCE` |

## 4. User Flow (Alur Kerja End-to-End)

### 4.1 Alur Onboarding & Aktivasi Outlet (Tahap 1 -> Tahap 2)

1. `OWNER_ADMIN` membuat akun tenant klien, mendaftarkan outlet per zona, dan mengunci parameter kontrak awal.
2. `TECHNICAL_PIC` melakukan Audit Awal di outlet (4 bidang), menginput aset beserta QR *opaque*, menandai temuan `MERAH`/`KUNING`/`HIJAU`, dan menerbitkan RAB pembenahan.
3. Tim menyelesaikan seluruh temuan berstatus `MERAH` dan mengunggah foto *after*.
4. `OUTLET_MANAGER` / `CLIENT_HQ` menandatangani **BAST Kondisi Normal** secara digital.
5. Sistem memverifikasi `red_findings_open == 0` dan `bast_signed == true`, lalu mengubah status outlet menjadi `ACTIVE_RETAINER`, mencatat `activated_at` untuk perhitungan retainer pro-rata/bulanan, dan mengaktifkan jadwal PM zona serta SLA Helpdesk.

### 4.2 Alur Helpdesk, Persetujuan RAB & Penyelesaian Lapangan (Tahap 3 & 4)

1. `OUTLET_MANAGER` memindai QR aset (atau memilih outlet/aset manual jika QR rusak), memilih prioritas, mengisi deskripsi singkat, dan menyimpan tiket (tercatat lokal <= 30 detik).
2. Sistem otomatis membuat `rules_snapshot`, menghitung target SLA WITA, dan memeriksa riwayat aset untuk menandai `WARRANTY_CANDIDATE` (30/90 hari).
3. `TECHNICAL_PIC` melakukan triase, menugaskan 1 `TECHNICIAN`, dan menetapkan jadwal (termasuk slot *night work* jika diperlukan).
4. **Cabang Biaya:**
   - *Retainer (`< 3 jam`, tanpa part)* atau *Garansi Valid*: Teknisi langsung mengerjakan tanpa potongan deposit.
   - *Korektif `<= Rp1.500.000`*: PIC membuat RAB (`Cost + 20%`), sistem memverifikasi saldo `available`, membuat `wallet_hold`, dan teknisi langsung eksekusi hari yang sama.
   - *Korektif `> Rp1.500.000`*: Sistem otomatis memicu `wallet_hold`, menjeda SLA (`AWAITING_APPROVAL`), dan mengirim notifikasi WhatsApp berisi Magic Link ke `CLIENT_HQ` (dengan fallback portal/email). `CLIENT_HQ` membuka pratinjau (`GET`), memeriksa rincian biaya + foto + estimasi sisa saldo, lalu klik **Setujui RAB** (`POST`). SLA otomatis dilanjutkan.
   - *Saldo Kurang pada P1*: Sistem menolak debit otomatis, menandai `UNFUNDED_EMERGENCY`, dan mengirim eskalasi manual ke PIC & `CLIENT_HQ`.
5. **Eksekusi Lapangan (PWA Offline-First):** Teknisi mengisi checklist, mengambil foto *before–during–after* (otomatis dikompresi lokal), dan menekan **"Selesai Kerjakan"** agar bukti masuk antrean sync. Tanda tangan `OUTLET_MANAGER` diminta pada langkah terpisah (**"Minta TTD Outlet"**) sehingga bukti kerja tidak hilang jika manajer outlet belum tersedia.
6. **Penutupan & Ledger:** `FINANCE` memverifikasi nota belanja fisik/digital, lalu sistem mengonsumsi `wallet_hold` dan menulis entri debit *append-only* ke `deposit_ledger_entries` dengan `idempotency_key` unik. Jika saldo menyentuh `<= 20%` (`Rp4.000.000`), worker mengirim notifikasi *Low Balance*.

## 5. Architecture (Arsitektur Sistem)

### 5.1 Deskripsi Arsitektur & Pola Integrasi

Sistem menggunakan **Full-Stack TypeScript Modular Monolith (5 Lapis)** dalam satu monorepo (`pnpm` + `Turborepo`) agar kontrak skema Zod, tipe data, dan aturan domain di `packages/shared` digunakan bersama oleh frontend (`apps/web`) dan backend (`apps/api`):

- **Isolasi Multi-Tenant Terpadu:** Satu helper transaksi database wajib dipakai baik oleh HTTP API maupun background worker (`BEGIN -> SET LOCAL app.current_tenant_id, app.current_user_id, app.current_role -> query -> COMMIT`). Database role aplikasi bukan owner dan tidak memiliki hak `BYPASSRLS`.
- **Tanpa Over-Engineering di Fase 1:** Tidak menggunakan Materialized Views atau CQRS terpisah; agregasi dashboard dan laporan bulanan menggunakan query PostgreSQL terindeks yang bersih.
- **Transactional Outbox & Reliable Worker:** Setiap event integrasi (notifikasi WhatsApp, alert saldo 20%, ekspor PDF bulanan) ditulis ke tabel `outbox_events` dalam transaksi DB yang sama, lalu diproses worker BullMQ dengan *exponential backoff + jitter*, *dedupe idempotency*, *Dead-Letter Queue* (DLQ), dan *manual fallback*.
- **Media Privat Aman:** Seluruh foto lapangan, nota belanja, dan PDF disimpan di private bucket S3/R2 dengan struktur path per `tenant_id` dan hanya disajikan lewat *Pre-Signed URL* berdurasi 15 menit setelah otorisasi backend (URL dilarang ditulis ke log).

### 5.2 Diagram Arsitektur

```mermaid
flowchart TB
    subgraph Users["1. Users (6 Peran RBAC)"]
        U1["Owner / Admin & Finance"]
        U2["Technical PIC"]
        U3["Client HQ & Outlet Manager"]
        U4["Teknisi Lapangan"]
    end

    subgraph Client["2. Client-Side (apps/web — Vue 3 Modular PWA)"]
        C1["Desktop Command Center (1280px+)"]
        C2["Mobile Field PWA (360px+) + IndexedDB Queue"]
        C3["Magic Link Preview & Confirm Page"]
    end

    subgraph Hosting["3. Hosting & Engine (Reverse Proxy + Monorepo Runtime)"]
        H1["HTTPS Edge / Caddy / Cloudflare"]
        H2["NestJS API (Fastify Adapter)"]
        H3["Shared Domain Rules (packages/shared — Zod)"]
        H4["Outbox Worker (BullMQ + Redis + DLQ)"]
    end

    subgraph Backend["4. Backend Data & Storage Services"]
        B1["PostgreSQL 16+ (Strict RLS + Wallet Locks + Append-Only Ledger)"]
        B2["Redis (Queue & Rate Limit)"]
        B3["Private Object Storage (S3 / Cloudflare R2)"]
    end

    subgraph External["5. External Services"]
        E1["WhatsApp Cloud API (4 Momen + Fallback)"]
        E2["Transactional Email (SMTP / Resend Fallback)"]
        E3["Error Tracking (Sentry) & Encrypted DB Backup"]
    end

    U1 --> C1
    U2 --> C1
    U3 --> C1
    U3 --> C3
    U4 --> C2

    C1 --> H1
    C2 --> H1
    C3 --> H1

    H1 --> H2
    H2 --> H3
    H2 --> B1
    H2 --> B3
    B1 -->|"Transactional Outbox"| H4
    H4 --> B2
    H4 -->|"Tenant-Scoped RLS Tx"| B1
    H4 --> B3
    H4 --> E1
    H4 --> E2
    H2 --> E3
    H4 --> E3
    B1 --> E3
```

## 6. Database Schema

### 6.1 Daftar Tabel Utama & Relasi Field

Seluruh tabel bisnis memiliki kolom `tenant_id UUID NOT NULL`, `created_at TIMESTAMPTZ`, dan dilindungi kebijakan PostgreSQL RLS. Seluruh nominal uang bertipe `BIGINT` (Rupiah integer).

| Tabel | Field Kunci & Aturan Integritas | Relasi Utama |
|---|---|---|
| `tenants` | `id (PK)`, `name`, `industry_code` (default `FNB`), `contract_config_jsonb`, `contract_start`, `contract_end`, `status` | Induk seluruh entitas bisnis |
| `users` | `id (PK)`, `tenant_id (nullable u/ internal)`, `role`, `email`, `phone`, `password_hash`, `is_active` | Berelasi ke `tenants`, `work_orders` |
| `outlets` | `id (PK)`, `tenant_id (FK)`, `name`, `zone` (`DENPASAR`/`BADUNG_SEL`/`BADUNG_UT`/`GIANYAR`), `status` (`AUDIT`/`REMEDIATION`/`ACTIVE_RETAINER`/`SUSPENDED`), `activated_at`, `bast_document_key` | `N:1` ke `tenants` |
| `assets` | `id (PK)`, `tenant_id (FK)`, `outlet_id (FK)`, `qr_token` (UNIQUE opaque), `category` (`PLUMBING`/`HVAC`/`ELECTRICAL`/`CIVIL`), `name`, `health_status` (`RED`/`YELLOW`/`GREEN`) | `N:1` ke `outlets` |
| `audit_findings` | `id (PK)`, `tenant_id (FK)`, `outlet_id (FK)`, `asset_id (FK)`, `severity` (`RED`/`YELLOW`/`GREEN`), `rab_estimate_idr`, `status` (`OPEN`/`VERIFIED_CLOSED`) | `N:1` ke `outlets` & `assets` |
| `work_orders` | `id (PK)`, `tenant_id (FK)`, `outlet_id (FK)`, `asset_id (FK)`, `parent_work_order_id (FK nullable)`, `assigned_technician_id (FK)`, `type` (`PM`/`CORRECTIVE`/`REMEDIATION`/`WARRANTY`), `priority` (`P1`/`P2`/`P3`), `status`, `rules_snapshot (JSONB)`, `sla_due_at`, `sla_paused_seconds`, `warranty_days`, `completed_at`, `client_signed_at`, `client_operation_id (UNIQUE)` | `N:1` ke `outlets`, `assets`, `users` |
| `work_order_clock_stops` | `id (PK)`, `tenant_id (FK)`, `work_order_id (FK)`, `reason` (`AWAITING_APPROVAL`/`PARTS_INDENT`/`ACCESS_PENDING`), `approval_status` (`PENDING_APPROVAL`/`APPROVED`/`REJECTED`), `requested_by`, `approved_by`, `started_at`, `ended_at` | `N:1` ke `work_orders` (append-only) |
| `rab_quotes` | `id (PK)`, `tenant_id (FK)`, `work_order_id (FK)`, `version_no`, `subtotal_cost_idr`, `fee_idr`, `tax_idr`, `total_final_idr`, `requires_approval (BOOL)`, `status` (`DRAFT`/`AWAITING_APPROVAL`/`APPROVED`/`REJECTED`/`UNFUNDED_EMERGENCY`) | `N:1` ke `work_orders` |
| `approval_tokens` | `id (PK)`, `tenant_id (FK)`, `rab_quote_id (FK)`, `token_hash (UNIQUE)`, `expires_at`, `consumed_at`, `approved_by_meta (JSONB)` | `N:1` ke `rab_quotes` |
| `wallet_accounts` | `id (PK)`, `tenant_id (FK, UNIQUE)`, `posted_balance_idr`, `active_holds_idr`, `alert_threshold_idr`, `version` (baris target `SELECT ... FOR UPDATE`) | `1:1` ke `tenants` |
| `wallet_holds` | `id (PK)`, `tenant_id (FK)`, `wallet_account_id (FK)`, `rab_quote_id (FK)`, `amount_idr`, `status` (`ACTIVE`/`CONSUMED`/`RELEASED`/`EXPIRED`), `expires_at` | `N:1` ke `wallet_accounts` & `rab_quotes` |
| `deposit_ledger_entries` | `id (PK)`, `tenant_id (FK)`, `wallet_account_id (FK)`, `work_order_id (FK nullable)`, `reversal_of_id (FK nullable)`, `idempotency_key (UNIQUE)`, `entry_type` (`TOPUP`/`CORRECTIVE_DEBIT`/`REVERSAL`), `direction` (`CREDIT`/`DEBIT`), `amount_idr (>0)`, `receipt_object_key`, `verified_by`, `created_at` *(Trigger blokir `UPDATE`/`DELETE`)* | `N:1` ke `wallet_accounts` |
| `media_attachments` | `id (PK)`, `tenant_id (FK)`, `work_order_id (FK)`, `media_upload_id (UNIQUE)`, `stage` (`BEFORE`/`DURING`/`AFTER`/`RECEIPT`/`BAST`), `object_key`, `sha256_hash`, `client_captured_at`, `server_received_at` | `N:1` ke `work_orders` |
| `outbox_events` | `id (PK)`, `tenant_id (FK)`, `event_type`, `payload (JSONB)`, `idempotency_key (UNIQUE)`, `status` (`PENDING`/`PROCESSED`/`DLQ`), `attempts`, `next_retry_at` | Diproses oleh BullMQ Worker |

### 6.2 Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    TENANTS ||--o{ OUTLETS : "memiliki"
    TENANTS ||--|| WALLET_ACCOUNTS : "memiliki 1 akun"
    TENANTS ||--o{ USERS : "akses tenant"
    OUTLETS ||--o{ ASSETS : "memiliki aset QR"
    OUTLETS ||--o{ AUDIT_FINDINGS : "audit awal"
    OUTLETS ||--o{ WORK_ORDERS : "lokasi kerja"
    ASSETS ||--o{ AUDIT_FINDINGS : "temuan"
    ASSETS ||--o{ WORK_ORDERS : "riwayat servis & garansi"
    WORK_ORDERS ||--o{ WORK_ORDER_CLOCK_STOPS : "jeda SLA"
    WORK_ORDERS ||--o{ RAB_QUOTES : "penawaran biaya"
    WORK_ORDERS ||--o{ MEDIA_ATTACHMENTS : "foto & nota"
    WORK_ORDERS ||--o| WORK_ORDERS : "parent anti split-ticket"
    RAB_QUOTES ||--o{ APPROVAL_TOKENS : "magic link"
    RAB_QUOTES ||--o{ WALLET_HOLDS : "reserve dana"
    WALLET_ACCOUNTS ||--o{ WALLET_HOLDS : "menahan saldo"
    WALLET_ACCOUNTS ||--o{ DEPOSIT_LEDGER_ENTRIES : "mutasi append-only"
    DEPOSIT_LEDGER_ENTRIES ||--o| DEPOSIT_LEDGER_ENTRIES : "reversal entry"
```

## 7. Tech Stack

### 7.1 Frontend, UI Kit, Chart & Grid

- **Framework:** Vue 3 (Composition API, `<script setup lang="ts">`, TypeScript Strict Mode) + Vite.
- **Struktur Modul:** Modular Vue sederhana (`src/features/<domain>`, `src/shared/`, `packages/ui`)—menghindari kompleksitas FSD penuh agar lincah untuk tim ramping dan AI agent.
- **State & Fetching:** Pinia (auth/UI state) + TanStack Query (server cache, invalidation, optimistic UI).
- **UI Kit & Styling:** Tailwind CSS terikat ketat ke `tokens.json` + komponen terkunci di `packages/ui` + ikon garis presisi **Lucide Icons** (`stroke-width: 1.5`).
- **Grid & Chart:** TanStack Table (search, filter zona/status, pagination, angka `tabular-nums`) + chart ringan berbasis SVG/Chart.js flat tanpa gradasi untuk tren kepatuhan SLA dan kesehatan aset.

### 7.2 Offline, Sync & Device API

- **PWA Engine:** Vite PWA + Workbox (caching asset statis dan shell aplikasi).
- **Offline Storage:** IndexedDB (melalui `Dexie.js`) khusus menyimpan Work Order yang ditugaskan ke teknisi aktif + antrean mutasi (`draft_local -> queued -> uploading -> uploaded -> acknowledged / failed_retryable`). Dilarang menyimpan refresh token/kredensial jangka panjang di IndexedDB.
- **Device API (Browser Native):** `MediaDevices` / `<input capture="environment">` untuk kamera lapangan, `html5-qrcode` / `BarcodeDetector` untuk scan QR *opaque*, serta kompresi gambar client-side (`browser-image-compression`, target <= 400 KB per foto) sebelum masuk antrean.
- **Timestamp:** Waktu server (`server_received_at`) adalah acuan resmi; waktu perangkat/GPS dicatat hanya sebagai metadata tambahan non-otoritatif.

### 7.3 Backend, Database, Auth & Storage

- **API Runtime:** Node.js 22 LTS + NestJS (Fastify Adapter) + TypeScript Strict + Zod (`packages/shared`).
- **Database & ORM:** PostgreSQL 16+ (sesuai versi stabil terbaru managed provider) + Drizzle ORM / Prisma + migrasi SQL eksplisit untuk kebijakan RLS & trigger *append-only*.
- **Auth & Security:** Argon2id password hashing, JWT Access Token (pendek, 15 menit) + Refresh Token di `HttpOnly; Secure; SameSite=Lax` cookie, RBAC Guard, dan Magic Link HMAC/hash single-use.
- **Queue & Cache:** Redis + BullMQ untuk memproses `outbox_events` secara idempoten dengan DLQ.
- **Object Storage:** Cloudflare R2 atau AWS S3 Private Bucket (enkripsi SSE, *Pre-Signed URL* 15 menit, validasi MIME & ukuran berkas).

### 7.4 Deployment, Email & Third-Party Service

- **Deployment & CI/CD:** Docker Compose / Managed Container + Caddy (TLS otomatis) + GitHub Actions menjalankan 7 Gerbang Mutu (Typecheck, Lint + Token/Contrast Check, Unit Domain Tests, PostgreSQL RLS & Ledger Concurrency Tests, OpenAPI Contract Check, Playwright E2E/A11y, Security Audit).
- **Messaging & Email:** WhatsApp Cloud API (4 momen kunci: Tiket P1/P2, Magic Link RAB `> Rp1,5 jt`, Alert Deposit 20%, Laporan Bulanan) dengan fallback otomatis ke Transactional Email (Resend/SMTP) dan kotak masuk portal web.
- **Observability Minimum:** Pino (structured JSON logs tanpa membocorkan token/URL), Sentry (error tracking API + Web), dan backup PostgreSQL harian terenkripsi dengan uji *restore* berkala.

## 8. Non-Functional Requirements (NFR)

### 8.1 Performance

- **API Latency:** p95 respon endpoint transaksional (daftar tiket, detail WO, mutasi ledger) `<= 500 ms`; p95 operasi berat (kompilasi PDF Laporan Bulanan) `<= 3 detik`.
- **Field Ticket Creation:** Target median waktu pelaporan dari scan QR hingga nomor tiket lokal tampil `<= 30 detik` pada perangkat Android kelas menengah di jaringan 4G lemah.
- **Upload Efisiensi:** Foto lapangan terkompresi otomatis (`<= 400 KB/foto`, maks 1600px sisi terpanjang) agar sinkronisasi antrean tetap lancar di lokasi sinyal terbatas.

### 8.2 Security

- **Zero Cross-Tenant Leakage:** Diverifikasi otomatis pada CI lewat integration test lintas Tenant A & Tenant B untuk HTTP API, connection pool reuse, dan BullMQ worker.
- **Financial Immutability:** Trigger database menolak keras `UPDATE`/`DELETE` pada `deposit_ledger_entries`; seluruh debit wajib punya `idempotency_key` dan verifikasi nota dari peran berbeda (*separation of duties*).
- **Approval & Media Protection:** Magic Link tidak boleh mengubah state lewat `GET`; Pre-Signed URL dan token dilarang muncul di server logs; seluruh endpoint dilindungi rate limiting dan validasi skema Zod.

### 8.3 Reliability & Backup (RTO/RPO)

- **Target Pemulihan:** **RPO <= 24 jam** (backup harian terenkripsi + WAL archiving jika tersedia di managed DB) dan **RTO <= 4 jam**.
- **Wajib Uji Restore:** Sebelum go-live 8 outlet, tim wajib menjalankan minimal 1 simulasi *restore* penuh ke lingkungan staging dan memverifikasi keutuhan saldo ledger.
- **Resilience Antrean:** Antrean offline teknisi wajib bertahan saat browser/tab ditutup paksa (*kill/restart*) dan tidak menghapus data lokal sebelum menerima `200 OK` acknowledgment dari server.

### 8.4 Compliance

- **Jejak Audit (Audit Trail):** Setiap perubahan status outlet (BAST), persetujuan/penolakan RAB, pengajuan/persetujuan *Clock Stop*, dan posting/reversal ledger menyimpan `actor_id`, `role`, `timestamp (WITA)`, dan `reason`.
- **Privasi & Retensi Media:** Foto area dapur/properti klien disimpan di bucket privat terisolasi per tenant; retensi media mengikuti masa kontrak aktif + masa arsip yang disepakati.
- **Kepatuhan Pajak:** Struktur breakdown `subtotal_cost`, `fee_idr`, dan `tax_idr` disiapkan sejak hari pertama; perlakuan PPN/PPh final ditetapkan bersama akuntan sebelum transaksi riil ditagihkan.

### 8.5 Accessibility

- **Standar Kontras WCAG 2.1 AA:** Seluruh pasangan teks normal dan tombol memenuhi rasio kontras minimal **4.5:1** (termasuk tombol primer `#B8571C` dengan teks `#FFFFFF` = ~4.75:1 dan teks sekunder/muted `#5C6B66` pada `#F5F6F4` = ~5.1:1).
- **Ergonomi Lapangan:** Target sentuh interaktif pada Mobile PWA minimal `44×44 px` (dan `48×48 px` untuk aksi utama lapangan).
- **Navigasi Keyboard & A11y Test:** Fokus ring terlihat jelas, seluruh form memiliki `<label>` semantik, dan diuji otomatis lewat Playwright axe-core pada CI.

## 9. Documentation & Deliverables

### 9.1 User Manual

Panduan operasional ringkas bergambar (PDF & bantuan dalam aplikasi) terpisah untuk 3 kelompok: **Kepala Outlet** (cara lapor QR, pantau PM, tanda tangan), **Manajemen Klien** (cara tinjau & setujui RAB Magic Link, baca saldo Buku/Hold/Tersedia, unduh laporan), dan **Teknisi Lapangan** (cara pakai mode offline, upload foto, ajukan jeda SLA).

### 9.2 API Documentation

Spesifikasi **OpenAPI 3.1** yang di-generate otomatis dari skema Zod (`packages/shared`), memuat daftar endpoint, payload request/response, kode error standar, header idempotency, dan contoh skenario per peran RBAC.

### 9.3 Admin Guide

Buku panduan untuk `OWNER_ADMIN` dan `FINANCE`: cara onboarding tenant baru, mengubah parameter kontrak untuk periode baru, memverifikasi nota & melakukan *reversal entry* ledger, menangani status `UNFUNDED_EMERGENCY`, serta memantau/memutar ulang (*replay*) antrean DLQ.

### 9.4 Technical Design Document (TDD)

Dokumen `BLUEPRINT_5_LAPIS.md` (v2.1) beserta koleksi **ADR (Architecture Decision Records)** di `docs/adr/` yang mencatat keputusan RLS transaction wrapper, skema `wallet_accounts` + `wallet_holds`, dan kontrak offline sync.

### 9.5 Standard Operating Procedure (SOP)

Prosedur manual *fallback* operasional saat terjadi gangguan: (1) SOP penanganan P1 saat saldo kurang (`UNFUNDED_EMERGENCY`), (2) SOP persetujuan RAB manual via portal/email jika WhatsApp Cloud API terganggu, dan (3) SOP sinkronisasi manual jika HP teknisi rusak saat masih ada antrean offline.

### 9.6 Training Materials

Sesi praktik (*hands-on*) 60 menit untuk tim teknisi & PIC Nata Raksa plus panduan video pendek 3 menit untuk Kepala Outlet Bakmi Akiu sebelum UAT 2 outlet dimulai (Minggu 9).

### 9.7 UI/UX Design System

Dokumen `DESIGN_SYSTEM.md` (v2.1), file mesin `tokens.json` (lolos kontras WCAG AA), pustaka komponen terkunci `packages/ui`, serta aturan konstitusi AI agent `AGENTS.md` (v2.1).

## 10. UI/UX Strategy

### 10.1 Prinsip Desain

Identitas visual **Signature Nata Raksa (*Modern Guardian Craft*)** memadukan ketegasan arsitektural dengan keterbacaan operasional tinggi:

1. **Flat, Tajam & Anti-AI-Slop:** Dilarang keras memakai gradasi dekoratif, *glassmorphism* (`backdrop-filter: blur`), bayangan tebal, warna neon generik, *nested cards*, dan emoji di elemen UI. Pemisahan area cukup memakai kontras permukaan `#F5F6F4` vs `#FFFFFF` dan garis rambut `1px solid #E5E7E5`.
2. **Satu Sumber Keputusan & CTA Kontekstual:** Maksimal 1 tombol primer Terracotta per konteks layar/modal. Daftar/tabel **dilarang** memuat tombol approval langsung yang duplikat; keputusan finansial hanya terjadi di halaman/drawer detail RAB yang menampilkan bukti foto, rincian `Cost + 20%`, dan dampak saldo.
3. **Pemisahan Tegas per Peran:** Elemen finansial (saldo deposit, tombol persetujuan RAB) tidak pernah dirender pada tampilan `TECHNICIAN` atau `OUTLET_MANAGER`.
4. **Presisi Angka:** Seluruh nilai Rupiah, countdown SLA WITA, dan nomor tiket wajib menggunakan `JetBrains Mono` dengan `tabular-nums`.

### 10.2 Matriks Komponen UI/UX per Modul

| Modul | Komponen Utama (`packages/ui`) | Aturan Interaksi & Aksesibilitas |
|---|---|---|
| **Dashboard (`reporting`)** | `KpiMetricStrip` (maks 4 metrik), `WalletBalanceBreakdown` (Buku / Di-Hold / Tersedia), `OutletHealthTable` (search + filter zona + pagination) | Tanpa *nested card*; tombol CTA primer tunggal di header (`Lapor Kerusakan` atau `Buat WO`). |
| **Onboarding (`onboarding`)** | `AuditChecklistForm`, `AssetHealthPill` (`MERAH`/`KUNING`/`HIJAU`), `QrLabelCard`, `BastActivationGateBanner` | Tombol aktivasi `ACTIVE_RETAINER` terkunci (*disabled* + tooltip alasan) selama `red_findings > 0`. |
| **Helpdesk & SLA (`helpdesk`)** | `QuickQrReportSheet`, `SlaCountdownBadge`, `ClockStopApprovalModal`, `WarrantyCandidateBanner` | Tabel antrean hanya punya 1 aksi netral **"Tinjau"** untuk membuka detail tiket/RAB. |
| **Field Mobile (`field`)** | `OfflineQueueStatusBar` (jumlah antrean + tombol retry), `BeforeAfterPhotoPicker`, `SplitCompletionBar` | Tombol **"Selesai Kerjakan"** terpisah dari **"Minta TTD Outlet"**; **"Ajukan Jeda SLA"** memunculkan form alasan wajib. Target sentuh >= 48px. |
| **Finance & Approval (`finance`)** | `RabDetailDrawer`, `DepositLedgerTable` (`tabular-nums`), `ReceiptVerifyPanel`, `MagicLinkConfirmView` | `MagicLinkConfirmView` menampilkan nama tenant, outlet, foto temuan, `Cost + 20%`, estimasi sisa saldo, dan tombol konfirmasi eksplisit `POST`. |

### 10.3 Panduan Visual & Interaksi

- **Color Palette (WCAG AA Verified):**
  - `brand.obsidianPine`: `#112221` (Sidebar desktop, header mobile — teks `#F5F6F4`, kontras > 14:1)
  - `brand.deepPine`: `#163A37` (Menu aktif, tombol sekunder solid — teks `#FFFFFF`, kontras ~12.4:1)
  - `brand.terracottaCta`: `#B8571C` (**Primary CTA Button** — teks `#FFFFFF`, kontras **~4.75:1 PASS AA**)
  - `brand.terracottaAccent`: `#D96B27` (Aksen non-teks kecil: ikon aktif, garis indikator, *progress bar*, headline besar >= 18pt)
  - `surface.alabaster`: `#F5F6F4` (Kanvas utama) | `surface.white`: `#FFFFFF` (Kartu & tabel) | `border.hairline`: `#E5E7E5`
  - `text.primary`: `#1C2421` | `text.secondary`: `#52605C` (~6.08:1) | `text.muted`: `#5C6B66` (~5.1:1 **PASS AA**)
  - Semantic Status: `Emerald #15803D` (Aman/Hijau), `Amber #B45309` (Kuning/Hold/Pending), `Crimson #DC2626` (Merah/P1/Breach).
- **Typography:** `Plus Jakarta Sans` (UI & Heading: 22px Page Title, 15px Section, 14px Body, 11px Uppercase Micro Label) + `JetBrains Mono` (`tabular-nums` untuk KPI 24px, nominal Rupiah, timer SLA, dan ID tiket).
- **Interactive Elements:** Radius tegas (`8px` kartu, `6px` tombol/input, `4px` badge status), fokus ring `2px solid #163A37` dengan offset `2px`, tanpa animasi berlebihan.
- **Responsiveness:**
  - *Desktop (`>= 1280px`)*: Sidebar kiri `240px`, topbar `56px`, area konten maks `1440px`, padding `24px`.
  - *Mobile Field (`360px–430px`)*: Header `52px`, 1 kolom padding `16px`, bottom navigation 4 tab (`Tugas`, `PM`, `Scan QR`, `Akun`), tinggi `60px`.
- **State Management (Wajib Tersedia di Seluruh Layar):**
  Setiap halaman dan modal wajib mengimplementasikan state lengkap: `Loading/Skeleton`, `Empty State`, `Offline/Cached Mode`, `Queue Syncing / Partial Failure / Retry`, `Storage Low Warning`, `Camera/Permission Denied`, `Session Expired`, `Approval Link Expired / Already Consumed`, `Low Deposit / Insufficient Balance`, `Clock Stop Pending`, dan `Signature Deferred/Refused`.
