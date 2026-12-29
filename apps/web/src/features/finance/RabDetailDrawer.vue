<script setup lang="ts">
import { formatIdr, type RabQuoteRecord } from "@nata-raksa/shared";
import { NrButton, NrDrawer, NrStatusPill } from "@nata-raksa/ui";

const props = defineProps<{
  open: boolean;
  rab: RabQuoteRecord | null;
  postedBalanceIdr: number;
  activeHoldsIdr: number;
}>();

const emit = defineEmits<{
  close: [];
  approve: [rabId: string];
}>();

function availableAfter(): number {
  return props.postedBalanceIdr - props.activeHoldsIdr;
}
</script>

<template>
  <NrDrawer
    :open="open && rab !== null"
    title="Detail RAB &amp; Dampak Saldo Deposit"
    :subtitle="rab ? `Versi v${rab.versionNo} · Formula Cost + Fee 20%` : ''"
    @close="emit('close')"
  >
    <div v-if="rab" class="space-y-5 text-sm">
      <div class="flex items-center justify-between">
        <span class="font-semibold text-ink-primary">{{ rab.description }}</span>
        <NrStatusPill
          :tone="
            rab.status === 'APPROVED'
              ? 'safe'
              : rab.status === 'UNFUNDED_EMERGENCY' || rab.status === 'REJECTED'
                ? 'critical'
                : 'warn'
          "
          :label="rab.status.replace('_', ' ')"
        />
      </div>

      <dl class="divide-y divide-border-hairline border-y border-border-hairline">
        <div class="flex justify-between py-2.5">
          <dt class="text-ink-secondary">Subtotal Biaya Belanja</dt>
          <dd class="nr-tabular font-medium text-ink-primary">{{ formatIdr(rab.subtotalCostIdr) }}</dd>
        </div>
        <div class="flex justify-between py-2.5">
          <dt class="text-ink-secondary">Fee Manajemen (20%)</dt>
          <dd class="nr-tabular font-medium text-ink-primary">{{ formatIdr(rab.feeIdr) }}</dd>
        </div>
        <div class="flex justify-between py-2.5">
          <dt class="text-ink-secondary">Pajak (PPN/PPh)</dt>
          <dd class="nr-tabular font-medium text-ink-primary">{{ formatIdr(rab.taxIdr) }}</dd>
        </div>
        <div class="flex justify-between py-2.5 font-semibold">
          <dt class="text-ink-primary">Total Final RAB</dt>
          <dd class="nr-tabular text-ink-primary">{{ formatIdr(rab.totalFinalIdr) }}</dd>
        </div>
      </dl>

      <dl class="divide-y divide-border-hairline rounded-card border border-border-hairline bg-surface-alabaster px-4">
        <div class="flex justify-between py-2.5">
          <dt class="text-ink-secondary">Saldo Buku</dt>
          <dd class="nr-tabular text-ink-primary">{{ formatIdr(postedBalanceIdr) }}</dd>
        </div>
        <div class="flex justify-between py-2.5">
          <dt class="text-ink-secondary">Total Di-Hold</dt>
          <dd class="nr-tabular text-status-warn-text">{{ formatIdr(activeHoldsIdr) }}</dd>
        </div>
        <div class="flex justify-between py-2.5 font-semibold">
          <dt class="text-ink-primary">Saldo Tersedia</dt>
          <dd class="nr-tabular text-status-safe-text">{{ formatIdr(availableAfter()) }}</dd>
        </div>
      </dl>
    </div>

    <template #footer>
      <div class="flex items-center justify-end gap-3">
        <NrButton variant="neutral" @click="emit('close')">Tutup</NrButton>
        <NrButton
          v-if="rab && rab.status === 'AWAITING_APPROVAL'"
          variant="primary"
          @click="emit('approve', rab.id)"
        >
          Setujui RAB
        </NrButton>
      </div>
    </template>
  </NrDrawer>
</template>
