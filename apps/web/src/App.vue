<script setup lang="ts">
import { computed, ref } from "vue";
import {
  BarChart3,
  Building2,
  CalendarDays,
  ClipboardCheck,
  Headset,
  ShieldCheck,
  Smartphone,
  Wallet,
} from "lucide-vue-next";
import { canViewFinancials, type UserRole } from "@nata-raksa/shared";
import { NrStatusPill } from "@nata-raksa/ui";
import TenantsPage from "./features/tenants/TenantsPage.vue";
import OnboardingPage from "./features/onboarding/OnboardingPage.vue";
import PreventivePage from "./features/preventive/PreventivePage.vue";
import HelpdeskPage from "./features/helpdesk/HelpdeskPage.vue";
import FinancePage from "./features/finance/FinancePage.vue";
import FieldPwaPage from "./features/field/FieldPwaPage.vue";
import ReportingPage from "./features/reporting/ReportingPage.vue";

const activeRole = ref<UserRole>("OWNER_ADMIN");
const activeModule = ref<
  "reporting" | "tenants" | "onboarding" | "preventive" | "helpdesk" | "finance" | "field"
>("reporting");
const showFinance = computed(() => canViewFinancials(activeRole.value));
</script>

<template>
  <div class="flex min-h-screen bg-surface-alabaster text-ink-primary">
    <aside class="hidden w-[240px] shrink-0 flex-col bg-brand-obsidian-pine text-ink-inverse-muted lg:flex">
      <div class="flex h-14 items-center gap-2 border-b border-brand-deep-pine px-5">
        <ShieldCheck :size="18" :stroke-width="1.5" class="text-brand-terracotta-accent" />
        <span class="text-[15px] font-semibold text-ink-inverse">Nata Raksa v2.1</span>
      </div>
      <nav aria-label="Navigasi utama" class="flex-1 space-y-1 p-3">
        <button
          type="button"
          class="flex min-h-touch-min w-full items-center gap-3 rounded-control px-3 text-left text-sm font-semibold transition-colors"
          :class="
            activeModule === 'reporting'
              ? 'bg-brand-deep-pine text-ink-inverse'
              : 'text-ink-inverse-muted hover:bg-brand-deep-pine/60'
          "
          @click="activeModule = 'reporting'"
        >
          <BarChart3 :size="16" :stroke-width="1.5" />
          Dashboard &amp; Laporan
        </button>
        <button
          type="button"
          class="flex min-h-touch-min w-full items-center gap-3 rounded-control px-3 text-left text-sm font-semibold transition-colors"
          :class="
            activeModule === 'tenants'
              ? 'bg-brand-deep-pine text-ink-inverse'
              : 'text-ink-inverse-muted hover:bg-brand-deep-pine/60'
          "
          @click="activeModule = 'tenants'"
        >
          <Building2 :size="16" :stroke-width="1.5" />
          Tenants &amp; Outlet
        </button>
        <button
          type="button"
          class="flex min-h-touch-min w-full items-center gap-3 rounded-control px-3 text-left text-sm font-semibold transition-colors"
          :class="
            activeModule === 'onboarding'
              ? 'bg-brand-deep-pine text-ink-inverse'
              : 'text-ink-inverse-muted hover:bg-brand-deep-pine/60'
          "
          @click="activeModule = 'onboarding'"
        >
          <ClipboardCheck :size="16" :stroke-width="1.5" />
          Audit &amp; Onboarding
        </button>
        <button
          type="button"
          class="flex min-h-touch-min w-full items-center gap-3 rounded-control px-3 text-left text-sm font-semibold transition-colors"
          :class="
            activeModule === 'preventive'
              ? 'bg-brand-deep-pine text-ink-inverse'
              : 'text-ink-inverse-muted hover:bg-brand-deep-pine/60'
          "
          @click="activeModule = 'preventive'"
        >
          <CalendarDays :size="16" :stroke-width="1.5" />
          Kalender PM Zona
        </button>
        <button
          type="button"
          class="flex min-h-touch-min w-full items-center gap-3 rounded-control px-3 text-left text-sm font-semibold transition-colors"
          :class="
            activeModule === 'helpdesk'
              ? 'bg-brand-deep-pine text-ink-inverse'
              : 'text-ink-inverse-muted hover:bg-brand-deep-pine/60'
          "
          @click="activeModule = 'helpdesk'"
        >
          <Headset :size="16" :stroke-width="1.5" />
          Helpdesk &amp; SLA
        </button>
        <button
          v-if="showFinance"
          type="button"
          class="flex min-h-touch-min w-full items-center gap-3 rounded-control px-3 text-left text-sm font-semibold transition-colors"
          :class="
            activeModule === 'finance'
              ? 'bg-brand-deep-pine text-ink-inverse'
              : 'text-ink-inverse-muted hover:bg-brand-deep-pine/60'
          "
          @click="activeModule = 'finance'"
        >
          <Wallet :size="16" :stroke-width="1.5" />
          Finance &amp; Deposit
        </button>
        <button
          type="button"
          class="flex min-h-touch-min w-full items-center gap-3 rounded-control px-3 text-left text-sm font-semibold transition-colors"
          :class="
            activeModule === 'field'
              ? 'bg-brand-deep-pine text-ink-inverse'
              : 'text-ink-inverse-muted hover:bg-brand-deep-pine/60'
          "
          @click="activeModule = 'field'"
        >
          <Smartphone :size="16" :stroke-width="1.5" />
          Field PWA Teknisi
        </button>
      </nav>
    </aside>

    <div class="flex min-w-0 flex-1 flex-col">
      <header class="flex h-14 items-center justify-between border-b border-border-hairline bg-surface-white px-6">
        <span class="text-sm font-semibold text-ink-secondary">Operasional Pilot Bali (WITA)</span>
        <NrStatusPill tone="safe" label="RLS Active" />
      </header>
      <main class="mx-auto w-full max-w-[1440px] flex-1 p-6">
        <ReportingPage v-if="activeModule === 'reporting'" />
        <TenantsPage v-else-if="activeModule === 'tenants'" />
        <OnboardingPage v-else-if="activeModule === 'onboarding'" />
        <PreventivePage v-else-if="activeModule === 'preventive'" />
        <HelpdeskPage v-else-if="activeModule === 'helpdesk'" />
        <FinancePage v-else-if="activeModule === 'finance' && showFinance" />
        <FieldPwaPage v-else />
      </main>
    </div>
  </div>
</template>
