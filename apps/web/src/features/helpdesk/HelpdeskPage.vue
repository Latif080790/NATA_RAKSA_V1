<script setup lang="ts">
import { computed, h, ref } from "vue";
import { AlertTriangle, Headset, Plus, QrCode, ShieldAlert } from "lucide-vue-next";
import type { Priority, TicketStatus } from "@nata-raksa/shared";
import {
  NrButton,
  NrDataTable,
  NrDrawer,
  NrEmptyState,
  NrStatusPill,
  type ColumnDef,
} from "@nata-raksa/ui";
import ClockStopApprovalModal from "./ClockStopApprovalModal.vue";
import SlaCountdownBadge from "./SlaCountdownBadge.vue";

interface QueueRow {
  id: string;
  ticketCode: string;
  outletName: string;
  zone: string;
  priority: Priority;
  title: string;
  status: TicketStatus;
  dueLabelWita: string;
  hasPendingClockStop: boolean;
  warrantyCandidate: boolean;
}

const priorityFilter = ref<"ALL" | Priority>("ALL");
const quickReportOpen = ref(false);
const reportMode = ref<"QR" | "MANUAL">("QR");
const qrInput = ref("");
const manualOutlet = ref("Bakmi Akiu Renon");
const reportTitle = ref("");
const reportPriority = ref<Priority>("P2");

const selectedTicket = ref<QueueRow | null>(null);
const clockStopModalOpen = ref(false);

const tickets = ref<QueueRow[]>([
  {
    id: "t-1",
    ticketCode: "NR-1001",
    outletName: "Bakmi Akiu Renon",
    zone: "DENPASAR",
    priority: "P1",
    title: "AC Cassette ruang makan mati total",
    status: "IN_PROGRESS",
    dueLabelWita: "14:00 WITA (4j)",
    hasPendingClockStop: true,
    warrantyCandidate: false,
  },
  {
    id: "t-2",
    ticketCode: "NR-1002",
    outletName: "Bakmi Akiu Canggu",
    zone: "BADUNG_UT",
    priority: "P2",
    title: "Seal pompa air booster kembali rembes",
    status: "WARRANTY_CANDIDATE",
    dueLabelWita: "48j (Night Work)",
    hasPendingClockStop: false,
    warrantyCandidate: true,
  },
  {
    id: "t-3",
    ticketCode: "NR-1003",
    outletName: "Bakmi Akiu Ubud",
    zone: "GIANYAR",
    priority: "P3",
    title: "Engsel pintu gudang kering longgar",
    status: "OPEN",
    dueLabelWita: "5 Hari Kerja",
    hasPendingClockStop: false,
    warrantyCandidate: false,
  },
]);

const filteredTickets = computed(() =>
  tickets.value.filter(
    (t) => priorityFilter.value === "ALL" || t.priority === priorityFilter.value
  )
);

const warrantyCandidateCount = computed(
  () => tickets.value.filter((t) => t.warrantyCandidate).length
);

function statusTone(status: TicketStatus): "safe" | "warn" | "critical" | "neutral" {
  if (status === "COMPLETED" || status === "WARRANTY_CLAIM") return "safe";
  if (status === "CLOCK_STOPPED" || status === "WARRANTY_CANDIDATE") return "warn";
  if (status === "CANCELLED") return "critical";
  return "neutral";
}

function submitQuickReport(): void {
  if (reportTitle.value.trim().length < 4) return;
  const nextCode = `NR-${1001 + tickets.value.length}`;
  tickets.value = [
    {
      id: `t-${Date.now()}`,
      ticketCode: nextCode,
      outletName: reportMode.value === "QR" ? `QR (${qrInput.value || "Scan"})` : manualOutlet.value,
      zone: "DENPASAR",
      priority: reportPriority.value,
      title: reportTitle.value.trim(),
      status: "OPEN",
      dueLabelWita: reportPriority.value === "P1" ? "4j WITA" : reportPriority.value === "P2" ? "48j WITA" : "5 Hari Kerja",
      hasPendingClockStop: false,
      warrantyCandidate: false,
    },
    ...tickets.value,
  ];
  reportTitle.value = "";
  qrInput.value = "";
  quickReportOpen.value = false;
}

function handleClockStopDecision(decision: "APPROVED" | "REJECTED"): void {
  if (!selectedTicket.value) return;
  const id = selectedTicket.value.id;
  tickets.value = tickets.value.map((t) =>
    t.id === id
      ? {
          ...t,
          hasPendingClockStop: false,
          status: decision === "APPROVED" ? "CLOCK_STOPPED" : t.status,
        }
      : t
  );
  selectedTicket.value = tickets.value.find((t) => t.id === id) ?? null;
  clockStopModalOpen.value = false;
}

const columns: ColumnDef<QueueRow, unknown>[] = [
  {
    accessorKey: "ticketCode",
    header: "No. Tiket",
    cell: ({ row }) => h("span", { class: "nr-tabular font-semibold text-ink-primary" }, row.original.ticketCode),
  },
  {
    accessorKey: "priority",
    header: "Prioritas",
    cell: ({ row }) =>
      h(NrStatusPill, {
        tone: row.original.priority === "P1" ? "critical" : row.original.priority === "P2" ? "warn" : "neutral",
        label: row.original.priority,
      }),
  },
  {
    accessorKey: "title",
    header: "Keluhan & Outlet",
    cell: ({ row }) =>
      h("div", {}, [
        h("p", { class: "font-medium text-ink-primary" }, row.original.title),
        h("p", { class: "text-xs text-ink-muted" }, `${row.original.outletName} · ${row.original.zone}`),
      ]),
  },
  {
    accessorKey: "dueLabelWita",
    header: "Target SLA (WITA)",
    cell: ({ row }) =>
      h(SlaCountdownBadge, {
        dueLabelWita: row.original.dueLabelWita,
        isPaused: row.original.status === "CLOCK_STOPPED",
        isUrgent: row.original.priority === "P1",
      }),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) =>
      h(NrStatusPill, {
        tone: statusTone(row.original.status),
        label: row.original.status.replace("_", " "),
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
            selectedTicket.value = row.original;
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
          Helpdesk 1 Pintu &amp; Mesin SLA WITA
        </h1>
        <p class="mt-1 text-sm text-ink-muted">
          Tahap 4 · Triase P1/P2/P3, Clock Stop Terotorisasi PIC, dan Deteksi Garansi 30/90 Hari
        </p>
      </div>
      <NrButton variant="primary" @click="quickReportOpen = true">
        <Plus :size="16" :stroke-width="1.5" />
        Lapor Kerusakan
      </NrButton>
    </div>

    <div
      v-if="warrantyCandidateCount > 0"
      class="flex items-center justify-between gap-4 rounded-card border border-status-warn-text bg-status-warn-bg px-4 py-3 text-sm text-status-warn-text"
    >
      <div class="flex items-center gap-2">
        <ShieldAlert :size="18" :stroke-width="1.5" />
        <span>
          Terdapat <strong>{{ warrantyCandidateCount }}</strong> tiket kandidat garansi retensi (30/90 hari) yang menunggu validasi PIC (biaya klien Rp0 bila disetujui).
        </span>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-3 rounded-card border border-border-hairline bg-surface-white p-4">
      <label class="flex items-center gap-2 text-sm text-ink-secondary">
        <span>Filter Prioritas</span>
        <select
          v-model="priorityFilter"
          class="min-h-touch-min rounded-control border border-border-hairline bg-surface-white px-3 text-sm text-ink-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep-pine"
        >
          <option value="ALL">Semua Prioritas</option>
          <option value="P1">P1 Emergency (4j/5j WITA)</option>
          <option value="P2">P2 Urgent (48j / Night Work)</option>
          <option value="P3">P3 Normal (3–5 Hari Kerja)</option>
        </select>
      </label>
    </div>

    <NrEmptyState
      v-if="filteredTickets.length === 0"
      title="Belum ada tiket pada filter ini"
      description="Gunakan tombol Lapor Kerusakan untuk membuat tiket via scan QR atau mode manual."
    >
      <template #icon>
        <Headset :size="20" :stroke-width="1.5" />
      </template>
    </NrEmptyState>

    <NrDataTable v-else :data="filteredTickets" :columns="columns" />

    <NrDrawer
      :open="selectedTicket !== null"
      :title="selectedTicket ? `Detail Tiket ${selectedTicket.ticketCode}` : 'Detail Tiket'"
      :subtitle="selectedTicket ? `${selectedTicket.outletName} · ${selectedTicket.zone}` : ''"
      @close="selectedTicket = null"
    >
      <div v-if="selectedTicket" class="space-y-4 text-sm">
        <p class="font-semibold text-ink-primary">{{ selectedTicket.title }}</p>
        <div
          v-if="selectedTicket.hasPendingClockStop"
          class="flex items-center justify-between gap-3 rounded-card border border-status-warn-text bg-status-warn-bg p-4 text-status-warn-text"
        >
          <div class="flex items-center gap-2">
            <AlertTriangle :size="16" :stroke-width="1.5" />
            <span>Teknisi mengajukan jeda SLA (PENDING_APPROVAL).</span>
          </div>
          <NrButton variant="secondary" @click="clockStopModalOpen = true">
            Review Jeda
          </NrButton>
        </div>
      </div>
    </NrDrawer>

    <NrDrawer
      :open="quickReportOpen"
      title="Lapor Cepat Kerusakan (QR / Tanpa QR)"
      subtitle="Target median pelaporan <= 30 detik sampai tercatat lokal"
      @close="quickReportOpen = false"
    >
      <div class="space-y-4 text-sm">
        <div class="flex gap-2">
          <NrButton
            :variant="reportMode === 'QR' ? 'secondary' : 'neutral'"
            @click="reportMode = 'QR'"
          >
            <QrCode :size="15" :stroke-width="1.5" />
            Scan / Kode QR
          </NrButton>
          <NrButton
            :variant="reportMode === 'MANUAL' ? 'secondary' : 'neutral'"
            @click="reportMode = 'MANUAL'"
          >
            Fallback Tanpa QR
          </NrButton>
        </div>

        <label v-if="reportMode === 'QR'" class="block">
          <span class="font-medium text-ink-primary">Token QR Opaque Aset</span>
          <input
            v-model="qrInput"
            type="text"
            placeholder="Contoh: nr_8f3k2m9p..."
            class="nr-tabular mt-1 min-h-touch-min w-full rounded-control border border-border-hairline bg-surface-white px-3 text-sm text-ink-primary"
          />
        </label>

        <label v-else class="block">
          <span class="font-medium text-ink-primary">Pilih Outlet</span>
          <select
            v-model="manualOutlet"
            class="mt-1 min-h-touch-min w-full rounded-control border border-border-hairline bg-surface-white px-3 text-sm text-ink-primary"
          >
            <option>Bakmi Akiu Renon</option>
            <option>Bakmi Akiu Canggu</option>
            <option>Bakmi Akiu Ubud</option>
          </select>
        </label>

        <label class="block">
          <span class="font-medium text-ink-primary">Prioritas Awal</span>
          <select
            v-model="reportPriority"
            class="mt-1 min-h-touch-min w-full rounded-control border border-border-hairline bg-surface-white px-3 text-sm text-ink-primary"
          >
            <option value="P1">P1 Emergency</option>
            <option value="P2">P2 Urgent</option>
            <option value="P3">P3 Normal</option>
          </select>
        </label>

        <label class="block">
          <span class="font-medium text-ink-primary">Ringkasan Keluhan</span>
          <input
            v-model="reportTitle"
            type="text"
            placeholder="Jelaskan kerusakan secara singkat"
            class="mt-1 min-h-touch-min w-full rounded-control border border-border-hairline bg-surface-white px-3 text-sm text-ink-primary"
          />
        </label>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NrButton variant="neutral" @click="quickReportOpen = false">Batal</NrButton>
          <NrButton
            variant="secondary"
            :disabled="reportTitle.trim().length < 4"
            @click="submitQuickReport"
          >
            Kirim Laporan
          </NrButton>
        </div>
      </template>
    </NrDrawer>

    <ClockStopApprovalModal
      :open="clockStopModalOpen && selectedTicket !== null"
      :ticket-code="selectedTicket?.ticketCode ?? ''"
      reason="PARTS_INDENT"
      technician-notes="Menunggu fan belt khusus dari supplier Denpasar"
      started-at-wita="2027-01-07 11:00 WITA"
      @close="clockStopModalOpen = false"
      @decide="(d) => handleClockStopDecision(d)"
    />
  </div>
</template>
