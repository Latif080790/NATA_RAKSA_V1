<script setup lang="ts">
import { ref } from "vue";
import { Bell, FileDown } from "lucide-vue-next";
import { formatIdr, type PortalInboxItem } from "@nata-raksa/shared";
import { NrButton, NrStatusPill } from "@nata-raksa/ui";

const selectedMonth = ref("2027-01");
const pdfDownloaded = ref(false);

const zoneMetrics = [
  { zone: "DENPASAR", slaPct: 98, activeOutlets: 2, totalOutlets: 2 },
  { zone: "BADUNG_SEL", slaPct: 96, activeOutlets: 2, totalOutlets: 2 },
  { zone: "BADUNG_UT", slaPct: 95, activeOutlets: 2, totalOutlets: 2 },
  { zone: "GIANYAR", slaPct: 97, activeOutlets: 2, totalOutlets: 2 },
];

const inboxItems = ref<PortalInboxItem[]>([
  {
    id: "inb-1",
    tenantId: "10000000-0000-4000-8000-000000000001",
    eventType: "RAB_MAGIC_LINK_REQUIRED",
    title: "Persetujuan RAB > Rp1,5 jt — Bakmi Akiu Renon",
    body: "Tautan persetujuan 6 jam diterbitkan (Cost + 20% = Rp2.400.000).",
    fallbackUsed: false,
    createdAt: "2027-01-07 10:15 WITA",
  },
  {
    id: "inb-2",
    tenantId: "10000000-0000-4000-8000-000000000001",
    eventType: "DEPOSIT_LOW_20_PCT",
    title: "Pengingat Saldo Deposit <= 20%",
    body: "Notifikasi fallback Email & Portal aktif saat gangguan WhatsApp Cloud API.",
    fallbackUsed: true,
    createdAt: "2027-01-08 09:00 WITA",
  },
]);

function triggerPdfDownload(): void {
  pdfDownloaded.value = true;
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-[22px] font-bold leading-[28px] text-ink-primary">
          Dashboard Eksekutif &amp; Laporan Bulanan
        </h1>
        <p class="mt-1 text-sm text-ink-muted">
          Periode {{ selectedMonth }} · Kepatuhan SLA WITA, Kesehatan Aset 8 Outlet &amp; Mutasi Deposit
        </p>
      </div>
      <NrButton variant="primary" @click="triggerPdfDownload">
        <FileDown :size="16" :stroke-width="1.5" />
        {{ pdfDownloaded ? "PDF Bulanan Siap" : "Unduh PDF Bulanan" }}
      </NrButton>
    </div>

    <div class="grid grid-cols-1 gap-4 md:grid-cols-4">
      <div class="rounded-card border border-border-hairline bg-surface-white p-4">
        <p class="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          Kepatuhan SLA (WITA)
        </p>
        <p class="nr-tabular mt-2 text-2xl font-bold text-status-safe-text">96.5%</p>
      </div>
      <div class="rounded-card border border-border-hairline bg-surface-white p-4">
        <p class="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          Outlet Aktif Retainer
        </p>
        <p class="nr-tabular mt-2 text-2xl font-bold text-ink-primary">8 / 8</p>
      </div>
      <div class="rounded-card border border-border-hairline bg-surface-white p-4">
        <p class="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          Aset Kondisi Hijau
        </p>
        <p class="nr-tabular mt-2 text-2xl font-bold text-status-safe-text">92%</p>
      </div>
      <div class="rounded-card border border-border-hairline bg-surface-white p-4">
        <p class="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          Saldo Deposit Tersedia
        </p>
        <p class="nr-tabular mt-2 text-2xl font-bold text-ink-primary">{{ formatIdr(17_600_000) }}</p>
      </div>
    </div>

    <section class="rounded-card border border-border-hairline bg-surface-white p-5">
      <h2 class="text-[15px] font-semibold text-ink-primary">
        Tren Kepatuhan SLA per Zona Bali (Target >= 95%)
      </h2>
      <div class="mt-4 space-y-3">
        <div
          v-for="item in zoneMetrics"
          :key="item.zone"
          class="grid grid-cols-[120px_1fr_64px] items-center gap-4 text-sm"
        >
          <span class="font-medium text-ink-secondary">{{ item.zone }}</span>
          <div class="h-3 overflow-hidden rounded-badge bg-surface-subtle">
            <div
              class="h-full bg-brand-deep-pine"
              :style="{ width: `${item.slaPct}%` }"
            />
          </div>
          <span class="nr-tabular text-right font-semibold text-ink-primary">{{ item.slaPct }}%</span>
        </div>
      </div>
    </section>

    <section class="rounded-card border border-border-hairline bg-surface-white p-5">
      <div class="flex items-center gap-2 border-b border-border-hairline pb-3">
        <Bell :size="16" :stroke-width="1.5" class="text-brand-deep-pine" />
        <h2 class="text-[15px] font-semibold text-ink-primary">
          Kotak Masuk Notifikasi Portal (4 Momen WA + Fallback Email)
        </h2>
      </div>
      <ul class="divide-y divide-border-hairline">
        <li v-for="msg in inboxItems" :key="msg.id" class="flex flex-wrap items-start justify-between gap-3 py-3.5 text-sm">
          <div>
            <p class="font-semibold text-ink-primary">{{ msg.title }}</p>
            <p class="mt-0.5 text-xs text-ink-secondary">{{ msg.body }}</p>
          </div>
          <div class="flex items-center gap-2">
            <NrStatusPill
              :tone="msg.fallbackUsed ? 'warn' : 'safe'"
              :label="msg.fallbackUsed ? 'FALLBACK EMAIL' : 'WA + PORTAL'"
            />
            <span class="nr-tabular text-xs text-ink-muted">{{ msg.createdAt }}</span>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>
