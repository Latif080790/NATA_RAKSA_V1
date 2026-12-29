<script setup lang="ts">
import { computed, ref } from "vue";
import { CheckCircle2, ClipboardCheck } from "lucide-vue-next";
import {
  formatIdr,
  type AssetCategory,
  type AssetRecord,
  type AuditFindingRecord,
} from "@nata-raksa/shared";
import { NrButton, NrDrawer, NrEmptyState, NrStatusPill } from "@nata-raksa/ui";
import BastActivationGateBanner from "./BastActivationGateBanner.vue";
import QrLabelCard from "./QrLabelCard.vue";

const outletName = "Bakmi Akiu Renon";
const outletId = "20000000-0000-4000-8000-000000000001";
const tenantId = "10000000-0000-4000-8000-000000000001";

const categoryFilter = ref<"ALL" | AssetCategory>("ALL");
const bastSigned = ref(false);
const isActivated = ref(false);
const bastDrawerOpen = ref(false);
const signerName = ref("");

const assets = ref<AssetRecord[]>([
  {
    id: "a1",
    tenantId,
    outletId,
    qrToken: "nr_8f3k2m9p7q1x4z6w2b5n8v",
    category: "PLUMBING",
    name: "Grease Trap Dapur Utama",
    healthStatus: "RED",
    createdAt: "2026-12-29T01:00:00Z",
  },
  {
    id: "a2",
    tenantId,
    outletId,
    qrToken: "nr_4c7t9y2u5i8o1p3a6s9d2f",
    category: "HVAC",
    name: "Exhaust Hood 2PK",
    healthStatus: "YELLOW",
    createdAt: "2026-12-29T01:00:00Z",
  },
  {
    id: "a3",
    tenantId,
    outletId,
    qrToken: "nr_9g1h3j5k7l2z4x6c8v0b2n",
    category: "ELECTRICAL",
    name: "Panel MCB 3-Phase",
    healthStatus: "GREEN",
    createdAt: "2026-12-29T01:00:00Z",
  },
  {
    id: "a4",
    tenantId,
    outletId,
    qrToken: "nr_2m4n6b8v0c2x4z6l8k0j2h",
    category: "CIVIL",
    name: "Keramik Lantai Area Cuci",
    healthStatus: "GREEN",
    createdAt: "2026-12-29T01:00:00Z",
  },
]);

const findings = ref<AuditFindingRecord[]>([
  {
    id: "f1",
    tenantId,
    outletId,
    assetId: "a1",
    severity: "RED",
    description: "Pipa pembuangan grease trap bocor di sambungan utama",
    photoObjectKey: `${tenantId}/audit/before-greasetrap.jpg`,
    afterPhotoObjectKey: null,
    verifiedByPicId: null,
    rabEstimateIdr: 950_000,
    status: "OPEN",
    createdAt: "2026-12-29T01:05:00Z",
    closedAt: null,
  },
  {
    id: "f2",
    tenantId,
    outletId,
    assetId: "a2",
    severity: "YELLOW",
    description: "Filter exhaust berkerak minyak, perlu pembersihan menyeluruh",
    photoObjectKey: `${tenantId}/audit/before-exhaust.jpg`,
    afterPhotoObjectKey: null,
    verifiedByPicId: null,
    rabEstimateIdr: 450_000,
    status: "OPEN",
    createdAt: "2026-12-29T01:10:00Z",
    closedAt: null,
  },
]);

const redOpenCount = computed(
  () => findings.value.filter((f) => f.severity === "RED" && f.status === "OPEN").length
);

const filteredAssets = computed(() =>
  assets.value.filter((a) => categoryFilter.value === "ALL" || a.category === categoryFilter.value)
);

function verifyCloseFinding(findingId: string): void {
  findings.value = findings.value.map((f) =>
    f.id === findingId
      ? {
          ...f,
          status: "VERIFIED_CLOSED",
          afterPhotoObjectKey: `${tenantId}/audit/after-${findingId}.jpg`,
          verifiedByPicId: "pic-verified",
          closedAt: new Date().toISOString(),
        }
      : f
  );
  const closed = findings.value.find((f) => f.id === findingId);
  if (closed) {
    assets.value = assets.value.map((a) =>
      a.id === closed.assetId ? { ...a, healthStatus: "GREEN" } : a
    );
  }
}

function submitBastSignature(): void {
  if (signerName.value.trim().length < 2) return;
  bastSigned.value = true;
  bastDrawerOpen.value = false;
}

function activateOutlet(): void {
  if (redOpenCount.value > 0 || !bastSigned.value) return;
  isActivated.value = true;
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-[22px] font-bold leading-[28px] text-ink-primary">
        Audit Awal 4 Bidang &amp; Onboarding — {{ outletName }}
      </h1>
      <p class="mt-1 text-sm text-ink-muted">
        Tahap 1 &amp; 2 · Plumbing, HVAC, Elektrikal, Sipil · Register Aset QR Opaque
      </p>
    </div>

    <BastActivationGateBanner
      :outlet-name="outletName"
      :red-open="redOpenCount"
      :bast-signed="bastSigned"
      :is-activated="isActivated"
      @sign-bast="bastDrawerOpen = true"
      @activate="activateOutlet"
    />

    <section class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-[15px] font-semibold text-ink-primary">Temuan Audit &amp; Pembenahan Awal</h2>
        <span class="nr-tabular text-xs font-semibold text-ink-secondary">
          {{ redOpenCount }} MERAH terbuka
        </span>
      </div>

      <div class="overflow-x-auto rounded-card border border-border-hairline bg-surface-white">
        <table class="w-full border-collapse text-left text-[13px] leading-[18px]">
          <thead>
            <tr class="border-b border-border-hairline bg-surface-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-secondary">
              <th class="px-4 py-3">Tingkat</th>
              <th class="px-4 py-3">Temuan</th>
              <th class="px-4 py-3">Estimasi RAB</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-4 py-3">Verifikasi PIC</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in findings"
              :key="item.id"
              class="border-b border-border-hairline last:border-b-0"
            >
              <td class="px-4 py-3">
                <NrStatusPill
                  :tone="item.severity === 'RED' ? 'critical' : item.severity === 'YELLOW' ? 'warn' : 'safe'"
                  :label="item.severity"
                />
              </td>
              <td class="px-4 py-3 text-ink-primary">{{ item.description }}</td>
              <td class="nr-tabular px-4 py-3 font-medium text-ink-primary">
                {{ formatIdr(item.rabEstimateIdr) }}
              </td>
              <td class="px-4 py-3">
                <NrStatusPill
                  :tone="item.status === 'VERIFIED_CLOSED' ? 'safe' : 'warn'"
                  :label="item.status === 'VERIFIED_CLOSED' ? 'Ditutup' : 'Terbuka'"
                />
              </td>
              <td class="px-4 py-3">
                <NrButton
                  v-if="item.status === 'OPEN'"
                  variant="neutral"
                  @click="verifyCloseFinding(item.id)"
                >
                  <CheckCircle2 :size="15" :stroke-width="1.5" />
                  Verifikasi After
                </NrButton>
                <span v-else class="text-xs text-ink-muted">Terverifikasi</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-[15px] font-semibold text-ink-primary">Register Aset &amp; Label QR Opaque</h2>
        <select
          v-model="categoryFilter"
          aria-label="Filter bidang aset"
          class="min-h-touch-min rounded-control border border-border-hairline bg-surface-white px-3 text-sm text-ink-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep-pine"
        >
          <option value="ALL">Semua Bidang (4)</option>
          <option value="PLUMBING">Plumbing &amp; Grease Trap</option>
          <option value="HVAC">HVAC &amp; Exhaust</option>
          <option value="ELECTRICAL">Elektrikal</option>
          <option value="CIVIL">Sipil &amp; Gedung</option>
        </select>
      </div>

      <NrEmptyState
        v-if="filteredAssets.length === 0"
        title="Belum ada aset pada bidang ini"
        description="Tambahkan aset saat inspeksi lapangan untuk mencetak label QR opaque."
      >
        <template #icon>
          <ClipboardCheck :size="20" :stroke-width="1.5" />
        </template>
      </NrEmptyState>

      <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <QrLabelCard
          v-for="asset in filteredAssets"
          :key="asset.id"
          :asset="asset"
          :outlet-name="outletName"
        />
      </div>
    </section>

    <NrDrawer
      :open="bastDrawerOpen"
      title="Tanda Tangan Digital BAST Kondisi Normal"
      subtitle="Wajib ditandatangani Kepala Outlet atau Manajemen Klien sebelum aktivasi"
      @close="bastDrawerOpen = false"
    >
      <div class="space-y-4">
        <p class="text-sm text-ink-secondary">
          Dengan menandatangani BAST ini, seluruh temuan MERAH pada {{ outletName }} dinyatakan telah selesai dan outlet siap memasuki layanan Preventive Maintenance &amp; Helpdesk.
        </p>
        <label class="block text-sm">
          <span class="font-medium text-ink-primary">Nama Penandatangan (Kepala Outlet / HQ)</span>
          <input
            v-model="signerName"
            type="text"
            placeholder="Contoh: Kepala Outlet Renon"
            class="mt-1 min-h-touch-min w-full rounded-control border border-border-hairline bg-surface-white px-3 text-sm text-ink-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-deep-pine"
          />
        </label>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NrButton variant="neutral" @click="bastDrawerOpen = false">Batal</NrButton>
          <NrButton
            variant="secondary"
            :disabled="signerName.trim().length < 2"
            @click="submitBastSignature"
          >
            Simpan TTD BAST
          </NrButton>
        </div>
      </template>
    </NrDrawer>
  </div>
</template>
