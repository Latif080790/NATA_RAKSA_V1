<script setup lang="ts">
import { computed } from "vue";

export type NrButtonVariant = "primary" | "secondary" | "neutral" | "danger";
export type NrButtonSize = "default" | "field";

const props = withDefaults(
  defineProps<{
    variant?: NrButtonVariant;
    size?: NrButtonSize;
    type?: "button" | "submit" | "reset";
    disabled?: boolean;
    loading?: boolean;
  }>(),
  {
    variant: "neutral",
    size: "default",
    type: "button",
    disabled: false,
    loading: false,
  }
);

const variantClasses = computed(() => {
  switch (props.variant) {
    case "primary":
      return "bg-brand-terracotta-cta text-ink-inverse border-transparent";
    case "secondary":
      return "bg-brand-deep-pine text-ink-inverse border-transparent";
    case "danger":
      return "bg-status-critical-text text-ink-inverse border-transparent";
    default:
      return "bg-surface-white text-ink-primary border-border-hairline hover:bg-surface-subtle";
  }
});

const sizeClasses = computed(() =>
  props.size === "field" ? "min-h-touch-field px-5 text-sm" : "min-h-touch-min px-4 text-sm"
);
</script>

<template>
  <button
    :type="type"
    :disabled="disabled || loading"
    :aria-busy="loading"
    class="inline-flex items-center justify-center gap-2 rounded-control border font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep-pine disabled:cursor-not-allowed disabled:opacity-50"
    :class="[variantClasses, sizeClasses]"
  >
    <slot />
  </button>
</template>
