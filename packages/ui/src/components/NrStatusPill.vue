<script setup lang="ts">
import { computed } from "vue";

export type NrStatusTone = "safe" | "warn" | "critical" | "neutral";

const props = withDefaults(
  defineProps<{
    tone?: NrStatusTone;
    label: string;
  }>(),
  {
    tone: "neutral",
  }
);

const toneClasses = computed(() => {
  switch (props.tone) {
    case "safe":
      return "bg-status-safe-bg text-status-safe-text";
    case "warn":
      return "bg-status-warn-bg text-status-warn-text";
    case "critical":
      return "bg-status-critical-bg text-status-critical-text";
    default:
      return "bg-surface-subtle text-ink-secondary";
  }
});
</script>

<template>
  <span
    class="inline-flex items-center rounded-badge px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]"
    :class="toneClasses"
  >
    {{ label }}
  </span>
</template>
