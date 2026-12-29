<script setup lang="ts">
import { computed, h, ref } from "vue";
import { Wallet } from "lucide-vue-next";
import {
  formatIdr,
  type DepositLedgerEntryRecord,
  type RabQuoteRecord,
} from "@nata-raksa/shared";
import { NrButton, NrDataTable, NrStatusPill, type ColumnDef } from "@nata-raksa/ui";
import MagicLinkConfirmView from "./MagicLinkConfirmView.vue";
import RabDetailDrawer from "./RabDetailDrawer.vue";

const postedBalanceIdr = ref(20_000_000);
const activeHoldsIdr = ref(2_400_000);
const alertThresholdIdr = 4_000_000;
const availableBalanceIdr = computed(() => postedBalanceIdr.value - activeHoldsIdr.value);

const selectedRab = ref<RabQuoteRecord | null>(null);

const rabList = ref<RabQuoteRecord[]>([
  {
    id: "rab-1",
    tenantId: "10000000-0000-4000-8000-000000000001",
    workOrderId: "wo-1",
    parentWorkOrderId: null,
    assetId: "a1",
    versionNo: 1,
    subtotalCostIdr: 2_000_000,
    feeIdr: 400_000,
    taxIdr: 0,
    totalFinalIdr: 2_400_000,
    requiresApproval: true,
    status: "AWAITING_APPROVAL",
    description: "Penggantian kompresor AC Cassette 2PK — Bakmi Akiu Renon",
    evidencePhotoKey: "evidence-ac.jpg",
    createdBy: "pic-1",
    createdAt: "2027-01-07T02:00:00Z",
  },
  {
    id: "rab-2",
    tenantId: "10000000-0000-4000-8000-000000000001",
    workOrderId: "wo-2",
    parentWorkOrderId: null,
    assetId: "a2",
    versionNo: 1,
    subtotalCostIdr: 900_000,
    feeIdr: 180_000,
    taxIdr: 0,
    totalFinalIdr: 1_080_000,
    requiresApproval: false,
    status: "APPROVED",
    description: "Penggantian seal & katup grease trap — Bakmi Akiu Kuta",
    evidencePhotoKey: "evidence-gt.jpg",
    createdBy: "pic-1",
    createdAt: "2027-01-06T05:00:00Z",
  },
]);

const ledgerEntries = ref<DepositLedgerEntryRecord[]>([
  {
    id: "led-1",
    tenantId: "10000000-0000-4000-8000-000000000001",
    walletAccountId: "w-1",
    workOrderId: null,
    reversalOfId: null,
    idempotencyKey: "topup-initial-2027",
    entryType: "TOPUP",
    direction: "CREDIT",
    amountIdr: 20_000_000,
    receiptObjectKey: "topup-initial.pdf",
    verifiedBy: "Komang Finance",
    createdAt: "2027-01-01T08:00:00+08:00",
  },
]);

function approveFromDrawer(rabId: string): void {
  rabList.value = rabList.value.map((r) =>
    r.id === rabId ? { ...r, status: "APPROVED" } : r
  );
  selectedRab.value = rabList.value.find((r) => r.id === rabId) ?? null;
}

const rabColumns: ColumnDef<RabQuoteRecord, unknown>[] = [
  {
    accessorKey: "description",
    header: "Rincian RAB",
    cell: ({ row }) => h("span", { class: "font-medium text-ink-primary" }, row.original.description),
  },
  {
    accessorKey: "totalFinalIdr",
    header: "Total (Cost + 20%)",
    cell: ({ row }) =>
      h("span", { class: "nr-tabular font-semibold text-ink-primary" }, formatIdr(row.original.totalFinalIdr)),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) =>
      h(NrStatusPill, {
        tone: row.original.status === "APPROVED" ? "safe" : "warn",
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
            selectedRab.value = row.original;
          },
        },
        () => "Tinjau"
      ),
  },
];

const ledgerColumns: ColumnDef<DepositLedgerEntryRecord, unknown>[] = [
  {
    accessorKey: "entryType",
    header: "Tipe Mutasi",
    cell: ({ row }) => h("span", { class: "font-medium text-ink-primary" }, row.original.entryType),
  },
  {
    accessorKey: "direction",
    header: "Arah",
    cell: ({ row }) =>
      h(NrStatusPill, {
        tone: row.original.direction === "CREDIT" ? "safe" : "critical",
        label: row.original.direction,
      }),
  },
  {
    accessorKey: "amountIdr",
    header: "Nominal",
    cell: ({ row }) =>
      h("span", { class: "nr-tabular font-semibold text-ink-primary" }, formatIdr(row.original.amountIdr)),
  },
  {
    accessorKey: "idempotencyKey",
    header: "Idempotency Key",
    cell: ({ row }) => h("span", { class: "nr-tabular text-xs text-ink-muted" }, row.original.idempotencyKey),
  },
];
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-[22px] font-bold leading-[28px] text-ink-primary">
          Dompet Deposit Prabayar &amp; Persetujuan RAB
        </h1>
        <p class="mt-1 text-sm text-ink-muted">
          Append-Only Ledger · Wallet Holds · Ambang Persetujuan &gt; Rp1.500.000
        </p>
      </div>
      <div class="inline-flex items-center gap-2 rounded-control border border-border-hairline bg-surface-white px-3 py-2 text-xs text-ink-secondary">
        <Wallet :size="15" :stroke-width="1.5" />
        <span>Alert Saldo Minimum: <strong class="nr-tabular">{{ formatIdr(alertThresholdIdr) }}</strong></span>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
      <div class="rounded-card border border-border-hairline bg-surface-white p-4">
        <p class="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          Saldo Buku (Posted)
        </p>
        <p class="nr-tabular mt-2 text-2xl font-bold text-ink-primary">
          {{ formatIdr(postedBalanceIdr) }}
        </p>
      </div>
      <div class="rounded-card border border-border-hairline bg-surface-white p-4">
        <p class="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          Saldo Di-Hold (Active Holds)
        </p>
        <p class="nr-tabular mt-2 text-2xl font-bold text-status-warn-text">
          {{ formatIdr(activeHoldsIdr) }}
        </p>
      </div>
      <div class="rounded-card border border-border-hairline bg-surface-white p-4">
        <p class="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          Saldo Tersedia (Available)
        </p>
        <p class="nr-tabular mt-2 text-2xl font-bold text-status-safe-text">
          {{ formatIdr(availableBalanceIdr) }}
        </p>
      </div>
    </div>

    <section class="space-y-3">
      <h2 class="text-[15px] font-semibold text-ink-primary">Daftar RAB (Klik Tinjau untuk Persetujuan)</h2>
      <NrDataTable :data="rabList" :columns="rabColumns" />
    </section>

    <section class="space-y-3">
      <h2 class="text-[15px] font-semibold text-ink-primary">Mutasi Deposit Ledger (Append-Only)</h2>
      <NrDataTable :data="ledgerEntries" :columns="ledgerColumns" />
    </section>

    <MagicLinkConfirmView />

    <RabDetailDrawer
      :open="selectedRab !== null"
      :rab="selectedRab"
      :posted-balance-idr="postedBalanceIdr"
      :active-holds-idr="activeHoldsIdr"
      @close="selectedRab = null"
      @approve="approveFromDrawer"
    />
  </div>
</template>
