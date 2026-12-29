# Nata Raksa v2.1 — Design System (*Modern Guardian Craft*)

Sumber kebenaran mesin: [tokens.json](./tokens.json) & aturan Guardian: [nr-uiux-guardian.md](../.agents/rules/nr-uiux-guardian.md).

## 1. Prinsip Arsitektur Visual
1. **Flat, Tajam & Anti-AI-Slop:** Tidak ada `linear-gradient`, `radial-gradient`, `backdrop-filter: blur`, bayangan tebal, *nested cards*, atau emoji di elemen UI. Pemisahan area memakai kontras permukaan `#F5F6F4` vs `#FFFFFF` dan garis `1px solid #E5E7E5`.
2. **Kontras WCAG 2.1 AA Terverifikasi:**
   - Primary CTA (`brand.terracottaCta` `#B8571C` + teks `#FFFFFF`) = ~4.75:1 (PASS AA).
   - Teks muted (`text.muted` `#5C6B66` pada `#F5F6F4`) = ~5.17:1 (PASS AA).
   - Status Critical (`status.criticalText` `#B91C1C` pada `#FEE2E2`) = ~5.27:1 (PASS AA; dikalibrasi dari `#DC2626` yang hanya 3.95:1 pada latar tint merah muda).
   - `brand.terracottaAccent` (`#D96B27`) hanya untuk aksen non-teks kecil atau judul besar `>= 18pt`.
3. **Presisi Angka:** Semua nilai Rupiah, countdown SLA WITA, KPI, dan ID tiket wajib memakai `JetBrains Mono` dengan `tabular-nums`.
4. **Satu Sumber Keputusan:** Maksimal 1 tombol primer `#B8571C` per layar/modal. Tabel antrean dilarang memuat tombol approval langsung; cukup 1 tombol netral **"Tinjau"** untuk membuka `Drawer` detail.
5. **Isolasi Peran Ketat:** Elemen finansial tidak pernah dirender pada peran `TECHNICIAN` dan `OUTLET_MANAGER`.
6. **Ergonomi Lapangan:** Target sentuh minimum `44×44 px` untuk semua kontrol interaktif dan `48×48 px` untuk aksi utama lapangan (`360px–430px`).

## 2. Primitif Terkunci (`packages/ui`)
- `NrButton` (varian `primary`, `secondary`, `neutral`, `danger`; ukuran `default` >= 44px, `field` >= 48px)
- `NrStatusPill` (`safe`, `warn`, `critical`, `neutral`)
- `NrDataTable` (berbasis `@tanstack/vue-table`, baris alternating `surface.subtle`, 1px hairline)
- `NrDrawer` (panel detail kanan untuk tinjauan RAB / WO tanpa nested card)
- `NrEmptyState` (ikon Lucide `stroke-width: 1.5`, teks jelas, CTA opsional)
- `NrSkeleton` (loading state tanpa animasi berlebihan)
- `NrConfirmModal` (konfirmasi eksplisit dengan fokus ring `2px solid #163A37`)

## 3. 11 Mandatory UI States
Setiap layar dan modal wajib menangani:
`Loading/Skeleton`, `Empty`, `Offline/Cached`, `Queue Syncing/Partial Failure/Retry`, `Storage Low`, `Camera/Permission Denied + Manual QR Fallback`, `Session Expired`, `Approval Link Expired/Already Consumed`, `Low Deposit/Insufficient Balance/UNFUNDED_EMERGENCY`, `Clock Stop Pending Approval`, dan `Signature Deferred/Refused`.
