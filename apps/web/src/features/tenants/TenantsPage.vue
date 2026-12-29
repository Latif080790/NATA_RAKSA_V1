<script setup lang="ts">
import { computed, h, ref } from "vue";
import { Building2, FileText, Search } from "lucide-vue-next";
import {
  formatIdr,
  type BaliZone,
  type ContractConfig,
  type OutletRecord,
} from "@nata-raksa/shared";
import {
  NrButton,
  NrDataTable,
  NrDrawer,
  NrEmptyState,
  NrSkeleton,
  NrStatusPill,
  type ColumnDef,
} from "@nata-raksa/ui";

const ZONE_LABELS: Record<BaliZone, string> = {
  DENPASAR: "Denpasar (Minggu 1)",
  BADUNG_SEL: "Badung Selatan (Minggu 2)",
  BADUNG_UT: "Badung Utara (Minggu 2)",
  GIANYAR: "Gianyar (Minggu 3)",
};

const isLoading = ref(false);
const errorMessage = ref<string | null>(null);
const searchQuery = ref("");
const selectedZone = ref<"ALL" | BaliZone>("ALL");
const contractDrawerOpen = ref(false);

const contract = ref<ContractConfig>({
  version: 1,
  retainerPerOutletIdr: 2_500_000,
  auditFeePerOutletIdr: 1_000_000,
  depositInitialIdr: 20_000_000,
  depositAlertPct: 20,
  approvalThresholdIdr: 1_500_000,
  feePct: 20,
  taxPct: 0,
});

const outlets = ref<OutletRecord[]>([
  { id: "20000000-0000-4000-8000-000000000001", tenantId: "10000000-0000-4000-8000-000000000001", name: "Bakmi Akiu Renon", zone: "DENPASAR", status: "AUDIT", activatedAt: null, bastDocumentKey: null, createdAt: "2026-12-29T00:00:00Z" },
  { id: "20000000-0000-4000-8000-000000000002", tenantId: "10000000-0000-4000-8000-000000000001", name: "Bakmi Akiu Teuku Umar", zone: "DENPASAR", status: "AUDIT", activatedAt: null, bastDocumentKey: null, createdAt: "2026-12-29T00:00:00Z" },
  { id: "20000000-0000-4000-8000-000000000003", tenantId: "10000000-0000-4000-8000-000000000001", name: "Bakmi Akiu Kuta", zone: "BADUNG_SEL", status: "REMEDIATION", activatedAt: null, bastDocumentKey: null, createdAt: "2026-12-29T00:00:00Z" },
  { id: "20000000-0000-4000-8000-000000000004", tenantId: "10000000-0000-4000-8000-000000000001", name: "Bakmi Akiu Jimbaran", zone: "BADUNG_SEL", status: "AUDIT", activatedAt: null, bastDocumentKey: null, createdAt: "2026-12-29T00:00:00Z" },
  { id: "20000000-0000-4000-8000-000000000005", tenantId: "10000000-0000-4000-8000-000000000001", name: "Bakmi Akiu Canggu", zone: "BADUNG_UT", status: "ACTIVE_RETAINER", activatedAt: "2026-12-20T08:00:00+08:00", bastDocumentKey: "bast-canggu.pdf", createdAt: "2026-12-29T00:00:00Z" },
  { id: "20000000-0000-4000-8000-000000000006", tenantId: "10000000-0000-4000-8000-000000000001", name: "Bakmi Akiu Seminyak", zone: "BADUNG_UT", status: "AUDIT", activatedAt: null, bastDocumentKey: null, createdAt: "2026-12-29T00:00:00Z" },
  { id: "20000000-0000-4000-8000-000000000007", tenantId: "10000000-0000-4000-8000-000000000001", name: "Bakmi Akiu Ubud", zone: "GIANYAR", status: "AUDIT", activatedAt: null, bastDocumentKey: null, createdAt: "2026-12-29T00:00:00Z" },
  { id: "20000000-0000-4000-8000-000000000008", tenantId: "10000000-0000-4000-8000-000000000001", name: "Bakmi Akiu Sanur Bypass", zone: "GIANYAR", status: "AUDIT", activatedAt: null, bastDocumentKey: null, createdAt: "2026-12-29T00:00:00Z" },
]);

const filteredOutlets = computed(() =>
  outlets.value.filter((o) => {
    const matchesZone = selectedZone.value === "ALL" || o.zone === selectedZone.value;
    const q = searchQuery.value.trim().toLowerCase();
    const matchesSearch = !q || o.name.toLowerCase().includes(q);
    return matchesZone && matchesSearch;
  })
);

function statusTone(status: OutletRecord["status"]): "safe" | "warn" | "critical" | "neutral" {
  if (status === "ACTIVE_RETAINER") return "safe";
  if (status === "REMEDIATION" || status === "AUDIT") return "warn";
  return "critical";
}

const columns: ColumnDef<OutletRecord, unknown>[] = [
  {
    accessorKey: "name",
    header: "Nama Outlet",
    cell: ({ row }) => h("span", { class: "font-medium text-ink-primary" }, row.original.name),
  },
  {
    accessorKey: "zone",
    header: "Zona PM Bali",
    cell: ({ row }) => h("span", { class: "text-ink-secondary" }, ZONE_LABELS[row.original.zone]),
  },
  {
    accessorKey: "status",
    header: "Status Aktivasi",
    cell: ({ row }) =>
      h(NrStatusPill, {
        tone: statusTone(row.original.status),
        label: row.original.status.replace("_", " "),
      }),
  },
  {
    id: "action",
    header: "Aksi",
    cell: () =>
      h(
        NrButton,
        {
          variant: "neutral",
          onClick: () => {
            contractDrawerOpen.value = true;
          },
        },
        () => "Tinjau"
      ),
  },
];
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-[22px] font-bold leading-[28px] text-ink-primary">
          Manajemen Tenant &amp; Outlet — Bakmi Akiu
        </h1>
        <p class="mt-1 text-sm text-ink-muted">
          Kontrak Versi v{{ contract.version }} · Sektor F&amp;B · Zona Operasional WITA
        </p>
      </div>
      <NrButton variant="primary" @click="contractDrawerOpen = true">
        <FileText :size="16" :stroke-width="1.5" />
        Tinjau Parameter Kontrak
      </NrButton>
    </div>

    <div class="grid grid-cols-1 gap-4 md:grid-cols-4">
      <div class="rounded-card border border-border-hairline bg-surface-white p-4">
        <p class="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          Total Outlet Pilot
        </p>
        <p class="nr-tabular mt-2 text-2xl font-bold text-ink-primary">{{ outlets.length }}</p>
      </div>
      <div class="rounded-card border border-border-hairline bg-surface-white p-4">
        <p class="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          Retainer / Outlet
        </p>
        <p class="nr-tabular mt-2 text-2xl font-bold text-ink-primary">
          {{ formatIdr(contract.retainerPerOutletIdr) }}
        </p>
      </div>
      <div class="rounded-card border border-border-hairline bg-surface-white p-4">
        <p class="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          Deposit Awal
        </p>
        <p class="nr-tabular mt-2 text-2xl font-bold text-ink-primary">
          {{ formatIdr(contract.depositInitialIdr) }}
        </p>
      </div>
      <div class="rounded-card border border-border-hairline bg-surface-white p-4">
        <p class="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          Ambang RAB (Cost + {{ contract.feePct }}%)
        </p>
        <p class="nr-tabular mt-2 text-2xl font-bold text-ink-primary">
          {{ formatIdr(contract.approvalThresholdIdr) }}
        </p>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-3 rounded-card border border-border-hairline bg-surface-white p-4">
      <label class="relative flex-1 min-w-[220px]">
        <span class="sr-only">Cari nama outlet</span>
        <Search
          :size="16"
          :stroke-width="1.5"
          class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
        />
        <input
          v-model="searchQuery"
          type="search"
          placeholder="Cari nama outlet..."
          class="min-h-touch-min w-full rounded-control border border-border-hairline bg-surface-white pl-9 pr-3 text-sm text-ink-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep-pine"
        />
      </label>

      <label class="flex items-center gap-2 text-sm text-ink-secondary">
        <span>Zona</span>
        <select
          v-model="selectedZone"
          class="min-h-touch-min rounded-control border border-border-hairline bg-surface-white px-3 text-sm text-ink-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep-pine"
        >
          <option value="ALL">Semua Zona (4)</option>
          <option value="DENPASAR">Denpasar</option>
          <option value="BADUNG_SEL">Badung Selatan</option>
          <option value="BADUNG_UT">Badung Utara</option>
          <option value="GIANYAR">Gianyar</option>
        </select>
      </label>
    </div>

    <NrSkeleton v-if="isLoading" :rows="4" />

    <div
      v-else-if="errorMessage"
      role="alert"
      class="rounded-card border border-status-critical-text bg-status-critical-bg p-4 text-sm text-status-critical-text"
    >
      {{ errorMessage }}
    </div>

    <NrEmptyState
      v-else-if="filteredOutlets.length === 0"
      title="Outlet tidak ditemukan"
      description="Ubah kata kunci pencarian atau pilih filter zona Bali lainnya."
    >
      <template #icon>
        <Building2 :size="20" :stroke-width="1.5" />
      </template>
    </NrEmptyState>

    <NrDataTable v-else :data="filteredOutlets" :columns="columns" />

    <NrDrawer
      :open="contractDrawerOpen"
      title="Parameter Kontrak Berversi"
      :subtitle="`Versi aktif v${contract.version} — snapshot otomatis ke setiap WO & RAB`"
      @close="contractDrawerOpen = false"
    >
      <dl class="divide-y divide-border-hairline text-sm">
        <div class="flex items-center justify-between py-3">
          <dt class="text-ink-secondary">Biaya Audit Awal / Outlet</dt>
          <dd class="nr-tabular font-semibold text-ink-primary">
            {{ formatIdr(contract.auditFeePerOutletIdr) }}
          </dd>
        </div>
        <div class="flex items-center justify-between py-3">
          <dt class="text-ink-secondary">Retainer Bulanan / Outlet</dt>
          <dd class="nr-tabular font-semibold text-ink-primary">
            {{ formatIdr(contract.retainerPerOutletIdr) }}
          </dd>
        </div>
        <div class="flex items-center justify-between py-3">
          <dt class="text-ink-secondary">Ambang Persetujuan RAB</dt>
          <dd class="nr-tabular font-semibold text-ink-primary">
            {{ formatIdr(contract.approvalThresholdIdr) }}
          </dd>
        </div>
        <div class="flex items-center justify-between py-3">
          <dt class="text-ink-secondary">Fee Manajemen</dt>
          <dd class="nr-tabular font-semibold text-ink-primary">{{ contract.feePct }}%</dd>
        </div>
        <div class="flex items-center justify-between py-3">
          <dt class="text-ink-secondary">Alert Saldo Deposit</dt>
          <dd class="nr-tabular font-semibold text-ink-primary">{{ contract.depositAlertPct }}%</dd>
        </div>
      </dl>
    </NrDrawer>
  </div>
</template>
