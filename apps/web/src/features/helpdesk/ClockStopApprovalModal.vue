<script setup lang="ts">
import { ref } from "vue";
import { NrButton, NrStatusPill } from "@nata-raksa/ui";

defineProps<{
  open: boolean;
  ticketCode: string;
  reason: "PARTS_INDENT" | "ACCESS_PENDING";
  technicianNotes: string;
  startedAtWita: string;
}>();

const emit = defineEmits<{
  close: [];
  decide: [decision: "APPROVED" | "REJECTED", notes: string];
}>();

const reviewNotes = ref("");
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-50 flex items-center justify-center bg-brand-obsidian-pine/50 p-4"
    role="dialog"
    aria-modal="true"
    aria-label="Persetujuan Jeda SLA"
  >
    <div class="w-full max-w-md rounded-card border border-border-hairline bg-surface-white p-6">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-[15px] font-semibold text-ink-primary">
          Review Clock Stop — <span class="nr-tabular">{{ ticketCode }}</span>
        </h2>
        <NrStatusPill tone="warn" label="PENDING APPROVAL" />
      </div>

      <dl class="mt-4 divide-y divide-border-hairline text-sm">
        <div class="flex justify-between py-2">
          <dt class="text-ink-secondary">Alasan Teknisi</dt>
          <dd class="font-semibold text-ink-primary">{{ reason }}</dd>
        </div>
        <div class="flex justify-between py-2">
          <dt class="text-ink-secondary">Mulai (WITA)</dt>
          <dd class="nr-tabular text-ink-primary">{{ startedAtWita }}</dd>
        </div>
        <div class="py-2">
          <dt class="text-ink-secondary">Catatan Lapangan</dt>
          <dd class="mt-1 text-ink-primary">{{ technicianNotes }}</dd>
        </div>
      </dl>

      <label class="mt-4 block text-sm">
        <span class="font-medium text-ink-primary">Catatan Keputusan PIC</span>
        <input
          v-model="reviewNotes"
          type="text"
          placeholder="Opsional: alasan menyetujui atau menolak jeda"
          class="mt-1 min-h-touch-min w-full rounded-control border border-border-hairline bg-surface-white px-3 text-sm text-ink-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep-pine"
        />
      </label>

      <div class="mt-6 flex items-center justify-end gap-3">
        <NrButton variant="neutral" @click="emit('close')">Tutup</NrButton>
        <NrButton variant="danger" @click="emit('decide', 'REJECTED', reviewNotes)">
          Tolak Jeda
        </NrButton>
        <NrButton variant="secondary" @click="emit('decide', 'APPROVED', reviewNotes)">
          Setujui Jeda
        </NrButton>
      </div>
    </div>
  </div>
</template>
