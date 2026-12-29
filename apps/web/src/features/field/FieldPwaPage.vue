<script setup lang="ts">
import { ref } from "vue";
import {
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  PenLine,
  QrCode,
  RefreshCw,
  User,
  WifiOff,
  Wrench,
} from "lucide-vue-next";
import { MAX_FIELD_PHOTO_BYTES, type OutletSignatureStatus } from "@nata-raksa/shared";
import { NrButton, NrDrawer, NrStatusPill } from "@nata-raksa/ui";

const activeTab = ref<"tugas" | "pm" | "scan" | "akun">("tugas");
const isOffline = ref(true);
const storageLow = ref(false);
const pendingQueueCount = ref(1);
const lastSyncLabel = ref("23:05 WITA");
const cameraPermissionDenied = ref(false);

const beforePhotoKb = ref<number | null>(240);
const afterPhotoKb = ref<number | null>(215);
const proofSaved = ref(false);
const signatureStatus = ref<OutletSignatureStatus>("PENDING");
const signatureDrawerOpen = ref(false);
const signatureReason = ref("");

const clockStopDrawerOpen = ref(false);
const clockStopReason = ref<"PARTS_INDENT" | "ACCESS_PENDING">("PARTS_INDENT");
const clockStopNotes = ref("");
const clockStopPending = ref(false);

function saveFieldProofOffline(): void {
  if (!beforePhotoKb.value || !afterPhotoKb.value) return;
  proofSaved.value = true;
  pendingQueueCount.value += 1;
}

function retryOfflineQueue(): void {
  isOffline.value = false;
  pendingQueueCount.value = 0;
  lastSyncLabel.value = "Baru saja (WITA)";
}

function submitSignature(status: "SIGNED" | "DEFERRED" | "REFUSED"): void {
  if ((status === "DEFERRED" || status === "REFUSED") && signatureReason.value.trim().length < 3) {
    return;
  }
  signatureStatus.value = status;
  signatureDrawerOpen.value = false;
}

function submitClockStopRequest(): void {
  if (clockStopNotes.value.trim().length < 5) return;
  clockStopPending.value = true;
  clockStopDrawerOpen.value = false;
}
</script>

<template>
  <div class="mx-auto flex min-h-[760px] max-w-[430px] flex-col overflow-hidden rounded-card border border-border-hairline bg-surface-alabaster">
    <header class="flex h-[52px] items-center justify-between bg-brand-obsidian-pine px-4 text-ink-inverse">
      <div class="flex items-center gap-2">
        <Wrench :size="16" :stroke-width="1.5" class="text-brand-terracotta-accent" />
        <span class="text-sm font-semibold">PWA Teknisi Lapangan</span>
      </div>
      <NrStatusPill :tone="isOffline ? 'warn' : 'safe'" :label="isOffline ? 'OFFLINE' : 'ONLINE'" />
    </header>

    <div
      class="flex items-center justify-between gap-2 border-b border-border-hairline px-4 py-2.5 text-xs"
      :class="pendingQueueCount > 0 ? 'bg-status-warn-bg text-status-warn-text' : 'bg-surface-white text-ink-secondary'"
    >
      <div class="flex items-center gap-2">
        <WifiOff v-if="isOffline" :size="14" :stroke-width="1.5" />
        <span>
          Antrean Offline: <strong class="nr-tabular">{{ pendingQueueCount }}</strong> · Sync:
          <span class="nr-tabular">{{ lastSyncLabel }}</span>
        </span>
      </div>
      <button
        type="button"
        class="inline-flex min-h-touch-min items-center gap-1 rounded-control border border-border-hairline bg-surface-white px-2.5 text-xs font-semibold text-ink-primary"
        @click="retryOfflineQueue"
      >
        <RefreshCw :size="13" :stroke-width="1.5" />
        Kirim Ulang
      </button>
    </div>

    <div
      v-if="storageLow"
      role="alert"
      class="border-b border-status-critical-text bg-status-critical-bg px-4 py-2 text-xs text-status-critical-text"
    >
      Penyimpanan lokal hampir penuh. Segera sinkronkan antrean foto sebelum mengambil foto baru.
    </div>

    <main class="flex-1 space-y-4 p-4">
      <template v-if="activeTab === 'tugas'">
        <section class="space-y-3 rounded-card border border-border-hairline bg-surface-white p-4">
          <div class="flex items-start justify-between gap-2">
            <div>
              <p class="nr-tabular text-xs font-semibold text-ink-muted">NR-1001 · P1 EMERGENCY</p>
              <h2 class="mt-0.5 text-[15px] font-semibold text-ink-primary">
                AC Cassette Ruang Makan Mati Total
              </h2>
              <p class="text-xs text-ink-secondary">Bakmi Akiu Renon · Denpasar</p>
            </div>
            <NrStatusPill :tone="proofSaved ? 'safe' : 'warn'" :label="proofSaved ? 'PENDING QC' : 'IN PROGRESS'" />
          </div>

          <div
            v-if="clockStopPending"
            class="rounded-control bg-status-warn-bg px-3 py-2 text-xs font-medium text-status-warn-text"
          >
            Pengajuan Jeda SLA berstatus PENDING_APPROVAL (menunggu persetujuan PIC).
          </div>

          <div class="grid grid-cols-2 gap-3 pt-1">
            <div class="rounded-control border border-border-hairline bg-surface-alabaster p-3">
              <div class="flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
                <Camera :size="14" :stroke-width="1.5" />
                Foto BEFORE
              </div>
              <p class="nr-tabular mt-1 text-xs text-ink-muted">
                {{ beforePhotoKb }} KB (maks {{ MAX_FIELD_PHOTO_BYTES / 1024 }} KB)
              </p>
            </div>
            <div class="rounded-control border border-border-hairline bg-surface-alabaster p-3">
              <div class="flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
                <Camera :size="14" :stroke-width="1.5" />
                Foto AFTER
              </div>
              <p class="nr-tabular mt-1 text-xs text-ink-muted">
                {{ afterPhotoKb }} KB (maks {{ MAX_FIELD_PHOTO_BYTES / 1024 }} KB)
              </p>
            </div>
          </div>

          <div class="space-y-2.5 pt-2">
            <NrButton
              variant="primary"
              size="field"
              class="w-full"
              :disabled="proofSaved"
              @click="saveFieldProofOffline"
            >
              <CheckCircle2 :size="18" :stroke-width="1.5" />
              {{ proofSaved ? "Bukti Tersimpan di Antrean" : "Selesai Kerjakan (Simpan Bukti)" }}
            </NrButton>

            <div class="grid grid-cols-2 gap-2.5">
              <NrButton variant="secondary" size="field" @click="signatureDrawerOpen = true">
                <PenLine :size="16" :stroke-width="1.5" />
                Minta TTD Outlet
              </NrButton>
              <NrButton variant="neutral" size="field" @click="clockStopDrawerOpen = true">
                <Clock :size="16" :stroke-width="1.5" />
                Ajukan Jeda SLA
              </NrButton>
            </div>
          </div>

          <p class="text-xs text-ink-muted">
            Status TTD Outlet: <strong class="text-ink-primary">{{ signatureStatus }}</strong>
          </p>
        </section>
      </template>

      <template v-else-if="activeTab === 'scan'">
        <section class="space-y-3 rounded-card border border-border-hairline bg-surface-white p-4">
          <div class="flex items-center justify-between">
            <h2 class="text-[15px] font-semibold text-ink-primary">Scan QR Opaque Aset</h2>
            <NrButton variant="neutral" @click="cameraPermissionDenied = !cameraPermissionDenied">
              {{ cameraPermissionDenied ? "Aktifkan Kamera" : "Simulasi Izin Ditolak" }}
            </NrButton>
          </div>
          <div
            v-if="cameraPermissionDenied"
            role="alert"
            class="rounded-control border border-status-warn-text bg-status-warn-bg p-3 text-xs text-status-warn-text"
          >
            Izin kamera ditolak. Gunakan fallback manual pilih outlet &amp; aset di bawah ini.
          </div>
          <label class="block text-sm">
            <span class="font-medium text-ink-primary">Input / Fallback Manual Aset</span>
            <select class="mt-1 min-h-touch-field w-full rounded-control border border-border-hairline bg-surface-white px-3 text-sm text-ink-primary">
              <option>Bakmi Akiu Renon — Grease Trap Dapur Utama</option>
              <option>Bakmi Akiu Renon — AC Cassette Ruang Makan</option>
              <option>Bakmi Akiu Kuta — Exhaust Hood 2PK</option>
            </select>
          </label>
        </section>
      </template>

      <template v-else>
        <section class="rounded-card border border-border-hairline bg-surface-white p-4 text-sm text-ink-secondary">
          <p class="font-semibold text-ink-primary">
            {{ activeTab === "pm" ? "Daftar PM Rutin Teknisi" : "Profil Teknisi Lapangan" }}
          </p>
          <p class="mt-1 text-xs text-ink-muted">
            Peran TECHNICIAN terisolasi penuh — data saldo deposit dan persetujuan RAB tidak ditampilkan.
          </p>
        </section>
      </template>
    </main>

    <nav
      aria-label="Navigasi lapangan mobile"
      class="grid h-[60px] grid-cols-4 border-t border-border-hairline bg-surface-white"
    >
      <button
        type="button"
        class="flex flex-col items-center justify-center gap-1 text-[11px] font-semibold"
        :class="activeTab === 'tugas' ? 'text-brand-deep-pine' : 'text-ink-muted'"
        @click="activeTab = 'tugas'"
      >
        <ClipboardList :size="18" :stroke-width="1.5" />
        Tugas
      </button>
      <button
        type="button"
        class="flex flex-col items-center justify-center gap-1 text-[11px] font-semibold"
        :class="activeTab === 'pm' ? 'text-brand-deep-pine' : 'text-ink-muted'"
        @click="activeTab = 'pm'"
      >
        <Wrench :size="18" :stroke-width="1.5" />
        PM
      </button>
      <button
        type="button"
        class="flex flex-col items-center justify-center gap-1 text-[11px] font-semibold"
        :class="activeTab === 'scan' ? 'text-brand-deep-pine' : 'text-ink-muted'"
        @click="activeTab = 'scan'"
      >
        <QrCode :size="18" :stroke-width="1.5" />
        Scan QR
      </button>
      <button
        type="button"
        class="flex flex-col items-center justify-center gap-1 text-[11px] font-semibold"
        :class="activeTab === 'akun' ? 'text-brand-deep-pine' : 'text-ink-muted'"
        @click="activeTab = 'akun'"
      >
        <User :size="18" :stroke-width="1.5" />
        Akun
      </button>
    </nav>

    <NrDrawer
      :open="signatureDrawerOpen"
      title="Minta Tanda Tangan Kepala Outlet"
      subtitle="Terpisah dari simpan bukti kerja; mendukung status ditunda atau ditolak"
      @close="signatureDrawerOpen = false"
    >
      <div class="space-y-4 text-sm">
        <label class="block">
          <span class="font-medium text-ink-primary">Catatan / Alasan (wajib jika ditunda/ditolak)</span>
          <input
            v-model="signatureReason"
            type="text"
            placeholder="Contoh: Kepala outlet sedang di luar lokasi"
            class="mt-1 min-h-touch-min w-full rounded-control border border-border-hairline bg-surface-white px-3 text-sm text-ink-primary"
          />
        </label>
        <div class="flex flex-col gap-2">
          <NrButton variant="secondary" size="field" @click="submitSignature('SIGNED')">
            Simpan TTD Outlet (SIGNED)
          </NrButton>
          <NrButton variant="neutral" size="field" @click="submitSignature('DEFERRED')">
            TTD Ditunda (DEFERRED)
          </NrButton>
          <NrButton variant="danger" size="field" @click="submitSignature('REFUSED')">
            TTD Ditolak (REFUSED)
          </NrButton>
        </div>
      </div>
    </NrDrawer>

    <NrDrawer
      :open="clockStopDrawerOpen"
      title="Ajukan Jeda SLA (PENDING_APPROVAL)"
      subtitle="Timer SLA tidak berhenti otomatis sampai disetujui Technical PIC"
      @close="clockStopDrawerOpen = false"
    >
      <div class="space-y-4 text-sm">
        <label class="block">
          <span class="font-medium text-ink-primary">Alasan Jeda</span>
          <select
            v-model="clockStopReason"
            class="mt-1 min-h-touch-min w-full rounded-control border border-border-hairline bg-surface-white px-3 text-sm text-ink-primary"
          >
            <option value="PARTS_INDENT">PARTS_INDENT (Menunggu Sparepart)</option>
            <option value="ACCESS_PENDING">ACCESS_PENDING (Akses Area Terbatas)</option>
          </select>
        </label>
        <label class="block">
          <span class="font-medium text-ink-primary">Keterangan Wajib</span>
          <input
            v-model="clockStopNotes"
            type="text"
            placeholder="Jelaskan kendala lapangan minimal 5 karakter"
            class="mt-1 min-h-touch-min w-full rounded-control border border-border-hairline bg-surface-white px-3 text-sm text-ink-primary"
          />
        </label>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NrButton variant="neutral" @click="clockStopDrawerOpen = false">Batal</NrButton>
          <NrButton
            variant="secondary"
            :disabled="clockStopNotes.trim().length < 5"
            @click="submitClockStopRequest"
          >
            Kirim Pengajuan Jeda
          </NrButton>
        </div>
      </template>
    </NrDrawer>
  </div>
</template>
