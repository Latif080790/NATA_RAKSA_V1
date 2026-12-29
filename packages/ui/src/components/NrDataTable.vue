<script setup lang="ts" generic="TData">
import {
  FlexRender,
  getCoreRowModel,
  useVueTable,
  type ColumnDef,
} from "@tanstack/vue-table";

const props = defineProps<{
  data: TData[];
  columns: ColumnDef<TData, unknown>[];
  emptyTitle?: string;
  emptyDescription?: string;
}>();

const table = useVueTable({
  get data() {
    return props.data;
  },
  get columns() {
    return props.columns;
  },
  getCoreRowModel: getCoreRowModel(),
});
</script>

<template>
  <div class="overflow-x-auto rounded-card border border-border-hairline bg-surface-white">
    <table class="w-full border-collapse text-left text-[13px] leading-[18px] text-ink-primary">
      <thead>
        <tr
          v-for="headerGroup in table.getHeaderGroups()"
          :key="headerGroup.id"
          class="border-b border-border-hairline bg-surface-subtle"
        >
          <th
            v-for="header in headerGroup.headers"
            :key="header.id"
            class="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-secondary"
          >
            <FlexRender
              v-if="!header.isPlaceholder"
              :render="header.column.columnDef.header"
              :props="header.getContext()"
            />
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="table.getRowModel().rows.length === 0">
          <td :colspan="columns.length" class="px-4 py-8 text-center text-ink-muted">
            <p class="font-semibold text-ink-primary">{{ emptyTitle ?? "Belum ada data" }}</p>
            <p v-if="emptyDescription" class="mt-1 text-xs text-ink-muted">
              {{ emptyDescription }}
            </p>
          </td>
        </tr>
        <tr
          v-for="(row, rowIdx) in table.getRowModel().rows"
          :key="row.id"
          class="border-b border-border-hairline last:border-b-0"
          :class="rowIdx % 2 === 1 ? 'bg-surface-subtle/50' : 'bg-surface-white'"
        >
          <td v-for="cell in row.getVisibleCells()" :key="cell.id" class="px-4 py-3 align-middle">
            <FlexRender :render="cell.column.columnDef.cell" :props="cell.getContext()" />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
