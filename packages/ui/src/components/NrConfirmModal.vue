<script setup lang="ts">
import NrButton from "./NrButton.vue";

withDefaults(
  defineProps<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel?: string;
    cancelLabel?: string;
    confirmVariant?: "primary" | "danger";
    loading?: boolean;
  }>(),
  {
    confirmLabel: "Konfirmasi",
    cancelLabel: "Batal",
    confirmVariant: "primary",
    loading: false,
  }
);

const emit = defineEmits<{
  confirm: [];
  cancel: [];
}>();
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-50 flex items-center justify-center bg-brand-obsidian-pine/50 p-4"
    role="dialog"
    aria-modal="true"
    :aria-label="title"
  >
    <div class="w-full max-w-md rounded-card border border-border-hairline bg-surface-white p-6">
      <h2 class="text-[15px] font-semibold text-ink-primary">{{ title }}</h2>
      <p class="mt-2 text-sm text-ink-secondary">{{ description }}</p>
      <div class="mt-6 flex items-center justify-end gap-3">
        <NrButton variant="neutral" :disabled="loading" @click="emit('cancel')">
          {{ cancelLabel }}
        </NrButton>
        <NrButton :variant="confirmVariant" :loading="loading" @click="emit('confirm')">
          {{ confirmLabel }}
        </NrButton>
      </div>
    </div>
  </div>
</template>
