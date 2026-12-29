# UAT (Minggu 9) & Go-Live Rollout Checklist 8 Outlet Bakmi Akiu (Minggu 10)

## 1. Gerbang Pra-UAT (Wajib 100% Hijau Sebelum Minggu 9)
- [x] **CI 7 Quality Gates:** Typecheck Strict, Lint + NR UI/UX Guardian (0 pelanggaran), WCAG 2.1 AA Contrast (9/9 pasangan >= 4.5:1), Unit & Domain Tests, PostgreSQL RLS & Ledger Concurrency Tests, OpenAPI 3.1 Contract Check, Security Audit.
- [ ] **Staging Restore Drill:** Jalankan `infra/scripts/backup-restore-drill.sh` di staging → pastikan RTO `<= 4 jam` dan hasil `reconcile-ledger.sql` = **0 baris drift (Rp0)**.
- [ ] **Seed & Akun Pilot:** 8 outlet Bakmi Akiu (4 zona Bali) + 6 akun peran RBAC teruji di staging.

## 2. Skenario UAT 2 Outlet Pilot (Minggu 9 — Target: Renon & Canggu)
| No | Skenario End-to-End | Kriteria Lulus | Status |
|---|---|---|---|
| 1 | **Onboarding & Activation Gate** | Aktivasi gagal (`422`) saat masih ada 1 temuan `MERAH` atau BAST kosong; sukses menjadi `ACTIVE_RETAINER` setelah `0 MERAH` + BAST ditandatangani. | [ ] |
| 2 | **PM Zona & Eskalasi Korektif** | Cron PM menjadwalkan hanya outlet aktif; temuan butuh sparepart otomatis memicu WO `CORRECTIVE` terpisah. | [ ] |
| 3 | **Helpdesk QR, SLA WITA & Garansi** | Scan QR (dan fallback manual) <= 30 detik; Clock Stop teknisi masuk `PENDING_APPROVAL`; tiket ulang <= 30/90 hari tertandai `WARRANTY_CANDIDATE` -> `Rp0`. | [ ] |
| 4 | **Finance, Magic Link & Ledger** | RAB `<= Rp1,5 jt` langsung hold; `> Rp1,5 jt` butuh Magic Link `POST` (6 jam, single-use); verifikasi nota oleh `FINANCE` berbeda & alert saldo `<= 20%`. | [ ] |
| 5 | **PWA Offline & Split Completion** | Foto `<= 400 KB`, antrean bertahan saat tab ditutup paksa offline, "Selesai Kerjakan" terpisah dari "Minta TTD Outlet", QC PIC menyetujui. | [ ] |
| 6 | **Reporting & Fallback Notifikasi** | Simulasi WA down otomatis masuk Email + Portal Inbox; PDF Eksekutif Bulanan terunduh `<= 3 detik`. | [ ] |

## 3. Rollout Bertahap ke 8 Outlet Bali (Minggu 10)
1. **Batch 1 (Denpasar — Minggu 1 PM):** Bakmi Akiu Renon, Bakmi Akiu Teuku Umar
2. **Batch 2 (Badung Selatan — Minggu 2 PM):** Bakmi Akiu Kuta, Bakmi Akiu Jimbaran
3. **Batch 3 (Badung Utara — Minggu 2 PM):** Bakmi Akiu Canggu, Bakmi Akiu Seminyak
4. **Batch 4 (Gianyar — Minggu 3 PM):** Bakmi Akiu Ubud, Bakmi Akiu Sanur Bypass

## 4. Kriteria Sign-Off Go-Live & Monitoring 30 Hari
- 0 bug blocker/major dari UAT 2 outlet, disetujui PIC / Product Owner (Moch. Latif Prasetya, ST).
- Rekonsiliasi saldo deposit = **Rp0**; Sentry error tracking & backup harian terenkripsi aktif.
- Kalibrasi baseline metrik 30 hari: kepatuhan SLA >= 95% (di luar Clock Stop sah), median persetujuan Magic Link < 2 jam, 100% WO memiliki foto *before–after*.
