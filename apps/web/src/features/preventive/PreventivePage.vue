<script setup lang="ts">
import { computed, h, ref } from "vue";
import { CalendarDays, Wrench } from "lucide-vue-next";
import {
  computeScheduledDateWita,
  isWithinRetainerScope,
  type BaliZone,
  type PmWorkOrderRecord,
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

const selectedMonth = ref("2027-01");
const selectedZone = ref<"ALL" | BaliZone>("ALL");
const isLoading = ref(false);
const errorMessage = ref<string | null>(null);
const selectedPm = ref<PmWorkOrderRecord | null>(null);

const ZONE_WEEK_CARDS = [
  { week: 1, title: "Minggu 1", subtitle: "Zona Denpasar", zones: ["DENPASAR"] as BaliZone[] },
  {
    week: 2,
    title: "Minggu 2",
    subtitle: "Zona Badung Sel & Ut",
    zones: ["BADUNG_SEL", "BADUNG_UT"] as BaliZone[],
  },
  { week: 3, title: "Minggu 3", subtitle: "Zona Gianyar", zones: ["GIANYAR"] as BaliZone[] },
  {
    week: 4,
    title: "Minggu 4",
    subtitle: "Follow-Up & Laporan Bulanan",
    zones: [] as BaliZone[],
  },
];

const pmOrders = ref<PmWorkOrderRecord[]>([
  {
    id: "pm-1",
    tenantId: "10000000-0000-4000-8000-000000000001",
    outletId: "20000000-0000-4000-8000-000000000001",
    outletName: "Bakmi Akiu Renon",
    zone: "DENPASAR",
    yearMonth: "2027-01",
    weekOfMonth: 1,
    scheduledDateWita: computeScheduledDateWita("2027-01", 1),
    scheduleKey: "10000000-0000-4000-8000-000000000001:20000000-0000-4000-8000-000000000001:2027-01",
    assignedTechnicianId: "Made Teknisi Lapangan",
    status: "COMPLETED",
    durationMinutes: 110,
    requiresSparepart: false,
    spawnedCorrectiveWoId: null,
    completedAt: "2027-01-03T10:30:00+08:00",
    createdAt: "2027-01-01T00:00:00+08:00",
  },
  {
    id: "pm-2",
    tenantId: "10000000-0000-4000-8000-000000000001",
    outletId: "20000000-0000-4000-8000-000000000005",
    outletName: "Bakmi Akiu Canggu",
    zone: "BADUNG_UT",
    yearMonth: "2027-01",
    weekOfMonth: 2,
    scheduledDateWita: computeScheduledDateWita("2027-01", 2),
    scheduleKey: "10000000-0000-4000-8000-000000000001:20000000-0000-4000-8000-000000000005:2027-01",
    assignedTechnicianId: "Made Teknisi Lapangan",
    status: "ASSIGNED",
    durationMinutes: null,
    requiresSparepart: false,
    spawnedCorrectiveWoId: null,
    completedAt: null,
    createdAt: "2027-01-01T00:00:00+08:00",
  },
  {
    id: "pm-3",
    tenantId: "10000000-0000-4000-8000-000000000001",
    outletId: "20000000-0000-4000-8000-000000000007",
    outletName: "Bakmi Akiu Ubud",
    zone: "GIANYAR",
    yearMonth: "2027-01",
    weekOfMonth: 3,
    scheduledDateWita: computeScheduledDateWita("2027-01", 3),
    scheduleKey: "10000000-0000-4000-8000-000000000001:20000000-0000-4000-8000-000000000007:2027-01",
    assignedTechnicianId: null,
    status: "SCHEDULED",
    durationMinutes: null,
    requiresSparepart: false,
    spawnedCorrectiveWoId: null,
    completedAt: null,
    createdAt: "2027-01-01T00:00:00+08:00",
  },
]);

const filteredOrders = computed(() =>
  pmOrders.value.filter(
    (o) =>
      o.yearMonth === selectedMonth.value &&
      (selectedZone.value === "ALL" || o.zone === selectedZone.value)
  )
);

function statusTone(status: PmWorkOrderRecord["status"]): "safe" | "warn" | "critical" | "neutral" {
  if (status === "COMPLETED") return "safe";
  if (status === "OVERDUE" || status === "CANCELLED") return "critical";
  if (status === "ASSIGNED" || status === "IN_PROGRESS") return "warn";
  return "neutral";
}

function weekOrderCount(week: number): number {
  return pmOrders.value.filter((o) => o.yearMonth === selectedMonth.value && o.weekOfMonth === week)
    .length;
}

const columns: ColumnDef<PmWorkOrderRecord, unknown>[] = [
  {
    accessorKey: "outletName",
    header: "Outlet",
    cell: ({ row }) => h("span", { class: "font-medium text-ink-primary" }, row.original.outletName),
  },
  {
    accessorKey: "zone",
    header: "Zona & Minggu",
    cell: ({ row }) =>
      h(
        "span",
        { class: "text-ink-secondary" },
        `${row.original.zone} · Minggu ${row.original.weekOfMonth}`
      ),
  },
  {
    accessorKey: "scheduledDateWita",
    header: "Tanggal (WITA)",
    cell: ({ row }) =>
      h("span", { class: "nr-tabular text-ink-primary" }, row.original.scheduledDateWita),
  },
  {
    accessorKey: "status",
    header: "Status PM",
    cell: ({ row }) =>
      h(NrStatusPill, {
        tone: statusTone(row.original.status),
        label: row.original.status,
      }),
  },
  {
    id: "action",
    header: "Aksi",
    cell: ({ row }) =>
      h(
        NrButton,
        {
          variant: "neutral",
          onClick: () => {
            selectedPm.value = row.original;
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
          Kalender Preventive Maintenance (PM) Zona Bali
        </h1>
        <p class="mt-1 text-sm text-ink-muted">
          Tahap 3 · Khusus outlet ACTIVE_RETAINER · Retainer (&lt; 3 jam, tanpa sparepart) vs Korektif terpisah
        </p>
      </div>
      <NrButton variant="primary">
        <CalendarDays :size="16" :stroke-width="1.5" />
        Generate Jadwal {{ selectedMonth }}
      </NrButton>
    </div>

    <div class="grid grid-cols-1 gap-4 md:grid-cols-4">
      <div
        v-for="card in ZONE_WEEK_CARDS"
        :key="card.week"
        class="rounded-card border border-border-hairline bg-surface-white p-4"
      >
        <p class="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          {{ card.title }}
        </p>
        <p class="mt-1 text-sm font-semibold text-ink-primary">{{ card.subtitle }}</p>
        <p class="nr-tabular mt-2 text-2xl font-bold text-ink-primary">
          {{ weekOrderCount(card.week) }}
          <span class="font-sans text-xs font-normal text-ink-muted">jadwal</span>
        </p>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-4 rounded-card border border-border-hairline bg-surface-white p-4">
      <label class="flex items-center gap-2 text-sm text-ink-secondary">
        <span>Periode</span>
        <input
          v-model="selectedMonth"
          type="month"
          class="nr-tabular min-h-touch-min rounded-control border border-border-hairline bg-surface-white px-3 text-sm text-ink-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep-pine"
        />
      </label>

      <label class="flex items-center gap-2 text-sm text-ink-secondary">
        <span>Zona</span>
        <select
          v-model="selectedZone"
          class="min-h-touch-min rounded-control border border-border-hairline bg-surface-white px-3 text-sm text-ink-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep-pine"
        >
          <option value="ALL">Semua Zona (4)</option>
          <option value="DENPASAR">Denpasar (Minggu 1)</option>
          <option value="BADUNG_SEL">Badung Selatan (Minggu 2)</option>
          <option value="BADUNG_UT">Badung Utara (Minggu 2)</option>
          <option value="GIANYAR">Gianyar (Minggu 3)</option>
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
      v-else-if="filteredOrders.length === 0"
      title="Belum ada jadwal PM untuk periode ini"
      description="Pastikan outlet sudah berstatus ACTIVE_RETAINER lalu klik Generate Jadwal."
    >
      <template #icon>
        <Wrench :size="20" :stroke-width="1.5" />
      </template>
    </NrEmptyState>

    <NrDataTable v-else :data="filteredOrders" :columns="columns" />

    <NrDrawer
      :open="selectedPm !== null"
      :title="selectedPm ? `Detail PM — ${selectedPm.outletName}` : 'Detail PM'"
      :subtitle="selectedPm ? `${selectedPm.zone} · Jadwal ${selectedPm.scheduledDateWita} WITA` : ''"
      @close="selectedPm = null"
    >
      <dl v-if="selectedPm" class="divide-y divide-border-hairline text-sm">
        <div class="flex items-center justify-between py-3">
          <dt class="text-ink-secondary">Status</dt>
          <dd>
            <NrStatusPill :tone="statusTone(selectedPm.status)" :label="selectedPm.status" />
          </dd>
        </div>
        <div class="flex items-center justify-between py-3">
          <dt class="text-ink-secondary">Teknisi Aktif (1:1)</dt>
          <dd class="font-medium text-ink-primary">
            {{ selectedPm.assignedTechnicianId ?? "Belum ditugaskan" }}
          </dd>
        </div>
        <div class="flex items-center justify-between py-3">
          <dt class="text-ink-secondary">Cakupan Pekerjaan</dt>
          <dd class="font-medium text-ink-primary">
            {{
              selectedPm.durationMinutes === null
                ? "Retainer (< 3 jam, tanpa sparepart)"
                : isWithinRetainerScope(selectedPm.durationMinutes, selectedPm.requiresSparepart)
                  ? `Retainer (${selectedPm.durationMinutes} menit)`
                  : "Dieskalasi ke WO Korektif"
            }}
          </dd>
        </div>
      </dl>
    </NrDrawer>
  </div>
</template>
