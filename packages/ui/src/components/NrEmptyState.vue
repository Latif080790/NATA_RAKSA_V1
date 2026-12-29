<script setup lang="ts">
import { Inbox } from "lucide-vue-next";

defineProps<{
  title: string;
  description?: string;
}>();
</script>

<template>
  <div class="flex flex-col items-center justify-center rounded-card border border-border-hairline bg-surface-white px-6 py-10 text-center">
    <div class="flex h-11 w-11 items-center justify-center rounded-control bg-surface-subtle text-ink-secondary">
      <slot name="icon">
        <Inbox :size="20" :stroke-width="1.5" />
      </slot>
    </div>
    <h3 class="mt-4 text-[15px] font-semibold text-ink-primary">{{ title }}</h3>
    <p v-if="description" class="mt-1 max-w-md text-sm text-ink-muted">{{ description }}</p>
    <div v-if="$slots.action" class="mt-4">
      <slot name="action" />
    </div>
  </div>
</template>
