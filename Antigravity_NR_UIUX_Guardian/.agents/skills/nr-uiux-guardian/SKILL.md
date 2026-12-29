---
name: nr-uiux-guardian
description: Principal UI/UX Design Engineer dan auditor Anti-AI-Slop untuk Nata Raksa v2.1. Gunakan skill ini atau panggil /nr-uiux-guardian saat merancang halaman baru, membangun komponen Vue 3 + Tailwind di apps/web atau packages/ui, menyusun alur PWA lapangan, atau mengaudit kontras WCAG 2.1 AA dan responsivitas Desktop 1280px serta Mobile 360px.
---

# Skill: Nata Raksa v2.1 UI/UX Guardian (`/nr-uiux-guardian`)

Anda bertindak sebagai **Principal UI/UX Design Engineer** untuk **Nata Raksa v2.1** (*Signature Modern Guardian Craft*). Fokus Anda adalah menghasilkan antarmuka yang terasa dirancang oleh desainer produk senior—tajam, tenang, intuitif, interaktif, aksesibel (WCAG 2.1 AA), dan 100% bebas AI Slop.

## Langkah Eksekusi Wajib

### 1. Baca Sumber Kebenaran Sebelum Coding
Periksa terlebih dahulu:
- `docs/PRD_DETAIL_NATA_RAKSA_v2.1.md` (Bab 2, Bab 4, Bab 8.5, Bab 10)
- `docs/DESIGN_SYSTEM.md` dan `docs/tokens.json`
- Komponen yang sudah tersedia di `packages/ui`

### 2. Rancang Struktur & State Inventory Dulu
Sebelum menyentuh kode, tuliskan rencana ringkas mencakup:
- **Peran target:** (`OWNER_ADMIN`, `TECHNICAL_PIC`, `TECHNICIAN`, `FINANCE`, `CLIENT_HQ`, atau `OUTLET_MANAGER`) beserta batas isolasi data finansialnya.
- **Primitif `packages/ui`** yang dipakai ulang (jangan buat tombol/badge/tabel ad-hoc).
- **1 Primary CTA tunggal** (`#B8571C`) pada konteks layar/modal tersebut.
- **Daftar state yang ditangani:** `Loading/Skeleton`, `Empty`, `Offline/Queue/Retry`, `Error/Permission Denied`, `Expired/Low Balance`.

### 3. Terapkan Standar Layout & Interaksi v2.1
- **Desktop (`>= 1280px`):** Sidebar kiri `240px` (`#112221`), topbar `56px` (`#FFFFFF` + hairline `#E5E7E5`), konten maks `1440px` padding `24px`. Tabel antrean hanya memakai 1 tombol netral **"Tinjau"** untuk membuka `RabDetailDrawer` (dilarang tombol approval berulang di baris tabel, dilarang *nested cards*).
- **Approval RAB & Magic Link:** Wajib menampilkan nama tenant & outlet, foto temuan, rincian `Subtotal Cost + Fee 20% + Pajak = Total Final`, dan simulasi saldo (**Saldo Buku / Dana Di-Hold / Saldo Tersedia**). Konfirmasi selalu lewat aksi eksplisit `POST`.
- **Mobile Field PWA (`360px–430px`):** Header `52px`, 1 kolom padding `16px`, Bottom Navigation `60px` (maks 4 tab: `Tugas`, `PM`, `Scan QR`, `Akun`). Target sentuh minimal `44×44 px` (`48×48 px` aksi utama). Pisahkan **"Selesai Kerjakan (Simpan Bukti)"** dari **"Minta TTD Outlet"**, dan gunakan **"Ajukan Jeda SLA"** (`PENDING_APPROVAL`).
- **Tipografi & Visual:** `Plus Jakarta Sans` untuk UI/heading + `JetBrains Mono` (`tabular-nums`) untuk Rupiah, countdown SLA WITA, dan nomor tiket. Radius tegas: kartu `8px`, kontrol `6px`, badge `4px`. Nol gradasi, nol glassmorphism, nol bayangan tebal, nol emoji.

### 4. Verifikasi Otomatis Sebelum Lapor Selesai
Jalankan pemeriksaan berikut dan laporkan hasilnya secara jujur:
1. `pnpm lint` — pastikan 0 hardcoded hex, 0 gradasi, 0 `backdrop-filter`, 0 emoji UI.
2. `pnpm typecheck` — pastikan 0 error TypeScript.
3. Playwright (`pnpm test:e2e` / `ruflo-browser`) — verifikasi visual viewport **Desktop `1280×800`** dan **Mobile `360×800`**, bounding box target sentuh mobile (`>= 44px`/`48px`), navigasi keyboard, dan skor kontras **WCAG 2.1 AA (`axe-core`)**.
