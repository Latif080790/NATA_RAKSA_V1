<script setup lang="ts">
import { X } from "lucide-vue-next";

defineProps<{
  open: boolean;
  title: string;
  subtitle?: string;
}>();

const emit = defineEmits<{
  close: [];
}>();
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-50 flex justify-end bg-brand-obsidian-pine/50"
    role="dialog"
    aria-modal="true"
    :aria-label="title"
  >
    <div class="flex h-full w-full max-w-lg flex-col border-l border-border-hairline bg-surface-white">
      <header class="flex items-start justify-between gap-4 border-b border-border-hairline px-6 py-4">
        <div>
          <h2 class="text-[15px] font-semibold leading-[20px] text-ink-primary">{{ title }}</h2>
          <p v-if="subtitle" class="mt-1 text-xs text-ink-muted">{{ subtitle }}</p>
        </div>
        <button
          type="button"
          aria-label="Tutup panel"
          class="inline-flex min-h-touch-min min-w-touch-min items-center justify-center rounded-control border border-border-hairline bg-surface-white text-ink-secondary hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep-pine"
          @click="emit('close')"
        >
          <X :size="18" :stroke-width="1.5" />
        </button>
      </header>
      <div class="flex-1 overflow-y-auto px-6 py-5">
        <slot />
      </div>
      <footer v-if="$slots.footer" class="border-t border-border-hairline bg-surface-alabaster px-6 py-4">
        <slot name="footer" />
      </footer>
    </div>
  </div>
</template>
