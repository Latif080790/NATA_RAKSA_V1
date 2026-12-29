<script setup lang="ts">
import { ref } from "vue";
import { ShieldCheck } from "lucide-vue-next";
import { formatIdr } from "@nata-raksa/shared";
import { NrButton, NrStatusPill } from "@nata-raksa/ui";

type LinkState = "VALID" | "EXPIRED" | "ALREADY_CONSUMED" | "INSUFFICIENT_BALANCE";

const linkState = ref<LinkState>("VALID");
const confirmed = ref(false);

function confirmPostApproval(): void {
  if (linkState.value !== "VALID") return;
  confirmed.value = true;
  linkState.value = "ALREADY_CONSUMED";
}
</script>

<template>
  <section class="rounded-card border border-border-hairline bg-surface-white p-6">
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-4">
      <div class="flex items-center gap-2">
        <ShieldCheck :size="18" :stroke-width="1.5" class="text-brand-deep-pine" />
        <h2 class="text-[15px] font-semibold text-ink-primary">
          Pratinjau Magic Link Approval (POST Atomik · TTL 6 Jam)
        </h2>
      </div>
      <select
        v-model="linkState"
        aria-label="Simulasi state Magic Link"
        class="min-h-touch-min rounded-control border border-border-hairline bg-surface-white px-3 text-xs text-ink-primary"
      >
        <option value="VALID">State: Valid (Siap Konfirmasi POST)</option>
        <option value="EXPIRED">State: Link Kedaluwarsa (&gt; 6 Jam)</option>
        <option value="ALREADY_CONSUMED">State: Sudah Digunakan (Single-Use)</option>
        <option value="INSUFFICIENT_BALANCE">State: Saldo Deposit Tidak Cukup</option>
      </select>
    </div>

    <div
      v-if="linkState === 'EXPIRED'"
      role="alert"
      class="mt-4 rounded-control border border-status-critical-text bg-status-critical-bg p-4 text-sm text-status-critical-text"
    >
      Tautan persetujuan telah kedaluwarsa (batas 6 jam). Minta PIC Nata Raksa menerbitkan ulang tautan baru.
    </div>

    <div
      v-else-if="linkState === 'ALREADY_CONSUMED'"
      class="mt-4 rounded-control border border-status-safe-text bg-status-safe-bg p-4 text-sm text-status-safe-text"
    >
      {{
        confirmed
          ? "Persetujuan RAB berhasil dikonfirmasi secara atomik melalui POST. SLA dilanjutkan."
          : "Tautan ini sudah pernah dikonsumsi (sekali pakai) dan tidak dapat digunakan ulang."
      }}
    </div>

    <div
      v-else-if="linkState === 'INSUFFICIENT_BALANCE'"
      role="alert"
      class="mt-4 rounded-control border border-status-warn-text bg-status-warn-bg p-4 text-sm text-status-warn-text"
    >
      Saldo deposit tersedia tidak mencukupi untuk menyetujui RAB ini. Lakukan top-up deposit terlebih dahulu.
    </div>

    <div v-else class="mt-4 space-y-4 text-sm">
      <div class="flex items-center justify-between">
        <div>
          <p class="font-semibold text-ink-primary">Bakmi Akiu — Outlet Renon</p>
          <p class="text-xs text-ink-muted">Penggantian kompresor AC Cassette 2PK (Cost + 20%)</p>
        </div>
        <NrStatusPill tone="warn" label="AWAITING APPROVAL" />
      </div>

      <dl class="divide-y divide-border-hairline border-y border-border-hairline">
        <div class="flex justify-between py-2">
          <dt class="text-ink-secondary">Total RAB (Cost + Fee 20%)</dt>
          <dd class="nr-tabular font-semibold text-ink-primary">{{ formatIdr(2_400_000) }}</dd>
        </div>
        <div class="flex justify-between py-2">
          <dt class="text-ink-secondary">Estimasi Sisa Saldo Tersedia</dt>
          <dd class="nr-tabular font-semibold text-status-safe-text">{{ formatIdr(17_600_000) }}</dd>
        </div>
      </dl>

      <div class="flex justify-end">
        <NrButton variant="secondary" @click="confirmPostApproval">
          Konfirmasi Persetujuan (POST)
        </NrButton>
      </div>
    </div>
  </section>
</template>
