---
trigger: glob
description: Aturan ketat UI/UX Anti-AI-Slop dan WCAG 2.1 AA untuk Nata Raksa v2.1 setiap kali menyentuh file frontend Vue 3, Tailwind, CSS, atau packages/ui.
globs:
  - "apps/web/**/*"
  - "packages/ui/**/*"
  - "**/*.vue"
  - "**/*.css"
---

# Aturan Wajib UI/UX Nata Raksa v2.1 (Signature Modern Guardian Craft)

Aturan ini aktif otomatis setiap kali Anda membuat atau mengubah kode antarmuka Nata Raksa v2.1.

## 1. Kunci Warna WCAG 2.1 AA (Wajib Token dari `docs/tokens.json`)
- **Dilarang menulis hex mentah** di file `.vue`/`.css`; gunakan token Tailwind/CSS dari `docs/tokens.json`.
- `brand.obsidianPine` (`#112221`): Sidebar desktop & header mobile (teks `#F5F6F4`).
- `brand.deepPine` (`#163A37`): Menu aktif, tombol sekunder solid, focus ring (`2px solid`, offset `2px`).
- `brand.terracottaCta` (`#B8571C`): **Primary CTA Button** dengan teks `#FFFFFF` (~4.75:1 **PASS AA**).
- `brand.terracottaAccent` (`#D96B27`): Hanya untuk ikon aktif, garis indikator, *progress bar*, atau headline besar `>= 18pt` (dilarang untuk tombol berteks putih ukuran normal).
- `surface.alabaster` (`#F5F6F4`) | `surface.white` (`#FFFFFF`) | `border.hairline` (`#E5E7E5`).
- `text.primary` (`#1C2421`) | `text.secondary` (`#52605C`) | `text.muted` (`#5C6B66`, ~5.1:1 **PASS AA**).
- Semantik Status: Hijau `#15803D`/`#DCFCE7`, Kuning/Hold `#B45309`/`#FEF3C7`, Merah/P1 `#DC2626`/`#FEE2E2`.

## 2. Larangan Keras Anti-AI-Slop (Auto-Reject)
1. **NO Gradients:** Dilarang `linear-gradient` / `radial-gradient` dekoratif.
2. **NO Glassmorphism & Heavy Shadows:** Dilarang `backdrop-filter: blur`, efek glow/neon, atau `box-shadow` tebal. Pisahkan elemen dengan kontras `#F5F6F4` vs `#FFFFFF` dan `1px solid #E5E7E5`.
3. **NO Nested Cards:** Dilarang menumpuk kartu di dalam kartu.
4. **NO UI Emojis:** Dilarang emoji di menu, tombol, judul, badge, atau notifikasi; gunakan **Lucide Icons** (`stroke-width: 1.5`).
5. **Angka Tabular Wajib:** Semua nominal Rupiah, timer SLA WITA, nomor tiket/WO, dan KPI wajib `JetBrains Mono` dengan `tabular-nums`.

## 3. Batas Interaksi & Peran (Audit v2.1)
- **Maks 1 Primary CTA (`#B8571C`)** per konteks layar atau modal.
- **Dilarang Approval Ganda di Tabel:** Baris tabel hanya menampilkan 1 aksi netral **"Tinjau"** yang membuka `RabDetailDrawer` atau halaman detail resmi.
- **Isolasi Peran Ketat:** Jangan pernah merender saldo deposit, tabel ledger, atau tombol approval RAB untuk peran `TECHNICIAN` dan `OUTLET_MANAGER`.
- **Mobile PWA (`360px–430px`):** Target sentuh minimal `44×44 px` (`48×48 px` untuk aksi utama), tombol **"Selesai Kerjakan"** terpisah dari **"Minta TTD Outlet"**, dan gunakan **"Ajukan Jeda SLA"** (status `PENDING_APPROVAL`, bukan jeda sepihak).
- **Wajib State Lengkap:** Tangani `Loading/Skeleton`, `Empty`, `Offline/Queue Syncing/Retry`, `Storage Low`, `Camera/QR Fallback`, `Session Expired`, `Link Expired/Consumed`, `Low Deposit/UNFUNDED_EMERGENCY`, dan `Signature Deferred`.
