<script setup lang="ts">
import { Lock, ShieldCheck } from "lucide-vue-next";
import { NrButton, NrStatusPill } from "@nata-raksa/ui";

defineProps<{
  outletName: string;
  redOpen: number;
  bastSigned: boolean;
  isActivated: boolean;
}>();

const emit = defineEmits<{
  signBast: [];
  activate: [];
}>();
</script>

<template>
  <section
    aria-label="Gerbang Aktivasi Outlet"
    class="flex flex-wrap items-center justify-between gap-4 rounded-card border border-border-hairline bg-surface-white p-5"
  >
    <div class="flex items-start gap-3">
      <div
        class="flex h-11 w-11 shrink-0 items-center justify-center rounded-control"
        :class="
          isActivated
            ? 'bg-status-safe-bg text-status-safe-text'
            : redOpen > 0
              ? 'bg-status-critical-bg text-status-critical-text'
              : 'bg-status-warn-bg text-status-warn-text'
        "
      >
        <ShieldCheck v-if="isActivated" :size="20" :stroke-width="1.5" />
        <Lock v-else :size="20" :stroke-width="1.5" />
      </div>
      <div>
        <div class="flex items-center gap-2">
          <h2 class="text-[15px] font-semibold text-ink-primary">
            Activation Gate — {{ outletName }}
          </h2>
          <NrStatusPill
            :tone="isActivated ? 'safe' : redOpen > 0 ? 'critical' : 'warn'"
            :label="isActivated ? 'ACTIVE RETAINER' : redOpen > 0 ? `${redOpen} MERAH TERBUKA` : 'SIAP BAST'"
          />
        </div>
        <p class="mt-1 text-sm text-ink-secondary">
          <template v-if="isActivated">
            Outlet aktif dalam cakupan Retainer, PM zona otomatis berjalan.
          </template>
          <template v-else-if="redOpen > 0">
            Aktivasi terkunci: selesaikan seluruh {{ redOpen }} temuan MERAH dan unggah foto after terlebih dahulu.
          </template>
          <template v-else-if="!bastSigned">
            0 temuan MERAH tersisa. Tanda tangani BAST Kondisi Normal untuk membuka aktivasi.
          </template>
          <template v-else>
            0 temuan MERAH dan BAST sudah ditandatangani. Outlet siap diaktifkan ke ACTIVE_RETAINER.
          </template>
        </p>
      </div>
    </div>

    <div class="flex items-center gap-3">
      <NrButton
        v-if="!bastSigned && !isActivated"
        variant="secondary"
        :disabled="redOpen > 0"
        :title="redOpen > 0 ? 'Selesaikan semua temuan MERAH terlebih dahulu' : 'Tanda tangani BAST'"
        @click="emit('signBast')"
      >
        Tanda Tangani BAST
      </NrButton>
      <NrButton
        v-if="!isActivated"
        variant="primary"
        :disabled="redOpen > 0 || !bastSigned"
        :title="
          redOpen > 0
            ? 'Terkunci: masih ada temuan MERAH terbuka'
            : !bastSigned
              ? 'Terkunci: BAST belum ditandatangani'
              : 'Aktifkan outlet ke ACTIVE_RETAINER'
        "
        @click="emit('activate')"
      >
        Aktifkan Retainer
      </NrButton>
    </div>
  </section>
</template>
