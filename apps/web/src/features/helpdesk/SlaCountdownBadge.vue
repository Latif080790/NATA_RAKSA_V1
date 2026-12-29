<script setup lang="ts">
import { Clock } from "lucide-vue-next";

defineProps<{
  dueLabelWita: string;
  isPaused?: boolean;
  isUrgent?: boolean;
}>();
</script>

<template>
  <span
    class="nr-tabular inline-flex items-center gap-1.5 rounded-badge px-2 py-1 text-xs font-semibold"
    :class="
      isPaused
        ? 'bg-status-warn-bg text-status-warn-text'
        : isUrgent
          ? 'bg-status-critical-bg text-status-critical-text'
          : 'bg-surface-subtle text-ink-primary'
    "
  >
    <Clock :size="13" :stroke-width="1.5" />
    <span>{{ isPaused ? `Jeda · ${dueLabelWita}` : dueLabelWita }}</span>
  </span>
</template>
