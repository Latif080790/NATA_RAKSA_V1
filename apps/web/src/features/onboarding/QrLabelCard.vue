<script setup lang="ts">
import { QrCode } from "lucide-vue-next";
import type { AssetRecord } from "@nata-raksa/shared";
import { NrStatusPill } from "@nata-raksa/ui";

defineProps<{
  asset: AssetRecord;
  outletName: string;
}>();

function healthTone(status: AssetRecord["healthStatus"]): "safe" | "warn" | "critical" {
  if (status === "GREEN") return "safe";
  if (status === "YELLOW") return "warn";
  return "critical";
}
</script>

<template>
  <article class="flex items-start justify-between gap-4 rounded-card border border-border-hairline bg-surface-white p-4">
    <div class="flex items-start gap-3">
      <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-control bg-brand-obsidian-pine text-ink-inverse">
        <QrCode :size="22" :stroke-width="1.5" />
      </div>
      <div>
        <h3 class="text-sm font-semibold text-ink-primary">{{ asset.name }}</h3>
        <p class="mt-0.5 text-xs text-ink-secondary">{{ outletName }} · {{ asset.category }}</p>
        <p class="nr-tabular mt-2 text-xs text-ink-muted">{{ asset.qrToken }}</p>
      </div>
    </div>
    <NrStatusPill :tone="healthTone(asset.healthStatus)" :label="asset.healthStatus" />
  </article>
</template>
