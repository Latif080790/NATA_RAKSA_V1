<script setup lang="ts">
import { NrButton, NrStatusPill } from "@nata-raksa/ui";
import { APPROVAL_THRESHOLD_IDR, formatIdr } from "@nata-raksa/shared";
</script>

<template>
  <div class="min-h-screen bg-surface-alabaster text-ink-primary">
    <header class="flex h-14 items-center justify-between border-b border-border-hairline bg-surface-white px-6">
      <div class="flex items-center gap-3">
        <span class="text-[15px] font-semibold text-ink-primary">Nata Raksa v2.1</span>
        <NrStatusPill tone="safe" label="Phase 0 Ready" />
      </div>
      <NrButton variant="primary">Lapor Kerusakan</NrButton>
    </header>
    <main class="mx-auto max-w-[1440px] p-6">
      <section class="rounded-card border border-border-hairline bg-surface-white p-6">
        <p class="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          Ambang Persetujuan RAB (WITA)
        </p>
        <p class="nr-tabular mt-2 text-2xl font-bold text-ink-primary">
          {{ formatIdr(APPROVAL_THRESHOLD_IDR) }}
        </p>
      </section>
    </main>
  </div>
</template>
