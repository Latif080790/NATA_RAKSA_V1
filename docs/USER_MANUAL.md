# Panduan Pengguna & Materi Pelatihan — Nata Raksa v2.1 (Pilot Bakmi Akiu)

## 1. Kepala Outlet (`OUTLET_MANAGER`)
- **Lapor Kerusakan Cepat (<= 30 detik):** Buka menu **Helpdesk & SLA** → klik **Lapor Kerusakan** → scan QR *opaque* pada mesin/aset (atau klik **Fallback Tanpa QR** jika stiker rusak/kamera diblokir) → pilih prioritas (P1/P2/P3) → tulis keluhan → **Kirim Laporan**.
- **Pantau PM Zona:** Buka **Kalender PM Zona** untuk melihat jadwal rutin bulanan outlet Anda (M1 Denpasar, M2 Badung, M3 Gianyar).
- **Tanda Tangan Digital:** Saat teknisi menyelesaikan perbaikan, klik tanda tangan pada layar **Minta TTD Outlet** (atau tandai *Deferred* jika tidak berada di lokasi).

## 2. Manajemen Klien (`CLIENT_HQ`)
- **Persetujuan RAB > Rp1.500.000 via Magic Link (TTL 6 jam):**
  1. Buka tautan dari WhatsApp / Email / Kotak Masuk Portal.
  2. Tinjau foto temuan, rincian `Cost + Fee 20%`, dan estimasi sisa saldo tersedia (`GET` tidak mengubah status).
  3. Klik **Konfirmasi Persetujuan (POST)** untuk mengesahkan RAB secara atomik dan melanjutkan SLA.
- **Pantau Saldo & Laporan Bulanan:** Buka **Dashboard & Laporan** untuk melihat **Saldo Buku / Di-Hold / Tersedia**, kepatuhan SLA WITA, dan tombol **Unduh PDF Bulanan**.

## 3. Teknisi Lapangan (`TECHNICIAN`)
- **Mode Offline PWA (1-Tangan):** Buka **Field PWA Teknisi** (navigasi bawah: `Tugas`, `PM`, `Scan QR`, `Akun`).
- **Penyelesaian Terpisah (*Split Completion*):**
  1. Ambil foto **BEFORE** & **AFTER** (otomatis terkompresi `<= 400 KB`) dan lengkapi checklist.
  2. Tekan **Selesai Kerjakan (Simpan Bukti)** — bukti langsung tersimpan aman di antrean offline meski tanpa sinyal dan tanpa menunggu TTD Kepala Outlet.
  3. Lanjutkan **Minta TTD Outlet** secara terpisah.
- **Ajukan Jeda SLA:** Tekan **Ajukan Jeda SLA**, pilih alasan (`PARTS_INDENT` / `ACCESS_PENDING`), dan isi keterangan. Jeda berstatus `PENDING_APPROVAL` hingga disetujui PIC.

## 4. Kurikulum Pelatihan Pra-UAT (Minggu 9)
- **Hands-On 60 Menit (Teknisi & PIC Nata Raksa):** Simulasi Audit 4 Bidang → Tutup Temuan MERAH → BAST → Generate PM → Simulasi Offline Mode & Sync Ulang → QC Review PIC.
- **Video Pendek 3 Menit (Kepala Outlet Bakmi Akiu):** Scan QR Lapor Cepat (60 dtk), Fallback Manual (45 dtk), Tanda Tangan Penyelesaian (45 dtk), Eskalasi P1 Darurat (30 dtk).
