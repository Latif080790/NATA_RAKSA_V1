<script setup lang="ts">
withDefaults(
  defineProps<{
    rows?: number;
  }>(),
  {
    rows: 3,
  }
);
</script>

<template>
  <div class="space-y-3 rounded-card border border-border-hairline bg-surface-white p-4" aria-busy="true">
    <div
      v-for="idx in rows"
      :key="idx"
      class="h-4 rounded-badge bg-surface-subtle"
      :class="idx === rows ? 'w-2/3' : 'w-full'"
    />
  </div>
</template>
