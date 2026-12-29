# Admin Guide & SOP Fallback Operasional — Nata Raksa v2.1

## Bagian A — Panduan Admin (`OWNER_ADMIN` & `FINANCE`)
1. **Onboarding Tenant & Kontrak Berversi:** Daftarkan klien & outlet per zona di modul **Tenants & Outlet**. Setiap perubahan kontrak menghasilkan versi baru (`v2`, `v3`) dengan audit log tanpa merusak `rules_snapshot` pekerjaan lama.
2. **Verifikasi Nota & Separation of Duties:** `FINANCE` wajib berbeda dari pembuat RAB (`TECHNICAL_PIC`). Setiap debit wajib melampirkan `receipt_object_key` dan `idempotency_key` unik.
3. **Koreksi Ledger (*Reversal Entry*):** Dilarang mengubah/menghapus baris `deposit_ledger_entries` (diblokir trigger DB). Gunakan endpoint `POST /api/finance/tenants/:tenantId/ledger/reversal` dengan alasan audit.
4. **Pemantauan & Replay DLQ:** Jika WhatsApp & Email gagal permanen, cek daftar `DLQ` di modul **Reporting** lalu jalankan `POST /api/tenants/:tenantId/reporting/dlq/:eventId/replay` setelah gateway pulih.

---

## Bagian B — 3 SOP Fallback Darurat (Wajib PRD Bab 9.5)

### SOP-01: Penanganan Tiket P1 Saat Saldo Kurang (`UNFUNDED_EMERGENCY`)
1. Sistem **tidak pernah** mengizinkan saldo deposit minus; RAB otomatis berstatus `UNFUNDED_EMERGENCY` dan memicu event eskalasi.
2. `TECHNICAL_PIC` segera menghubungi `CLIENT_HQ` via telepon/WhatsApp untuk konfirmasi persetujuan darurat & transfer top-up.
3. Setelah bukti transfer diterima, `FINANCE` memposting `TOPUP` pada ledger agar saldo tersedia mencukupi, lalu RAB diterbitkan ulang / disetujui.

### SOP-02: Gangguan WhatsApp Cloud API (Fallback Portal & Email)
1. `OutboxWorkerService` otomatis memindahkan pengiriman gagal WA ke **Transactional Email** + **Kotak Masuk Portal Web** tanpa duplikasi.
2. `CLIENT_HQ` cukup login ke portal web → menu **Dashboard & Laporan** → **Kotak Masuk Notifikasi** atau menu **Finance & Deposit** → klik **Tinjau** untuk menyetujui RAB `> Rp1,5 jt`.

### SOP-03: HP Teknisi Rusak/Hilang Saat Masih Ada Antrean Offline
1. `TECHNICAL_PIC` segera menonaktifkan akun perangkat lama (revoke refresh token).
2. Jika foto masih tersimpan di kartu memori / perangkat cadangan, unggah manual lewat akun `TECHNICAL_PIC` dengan catatan audit *manual recovery*.
3. Jika foto hilang total, teknisi pengganti melakukan dokumentasi ulang kondisi aktual (`AFTER`) dan PIC mencatat alasan pada QC Review.
