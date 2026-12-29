<script setup lang="ts">
import { Building2, ShieldCheck } from "lucide-vue-next";
import { NrStatusPill } from "@nata-raksa/ui";
import TenantsPage from "./features/tenants/TenantsPage.vue";
</script>

<template>
  <div class="flex min-h-screen bg-surface-alabaster text-ink-primary">
    <aside class="hidden w-[240px] shrink-0 flex-col bg-brand-obsidian-pine text-ink-inverse-muted lg:flex">
      <div class="flex h-14 items-center gap-2 border-b border-brand-deep-pine px-5">
        <ShieldCheck :size="18" :stroke-width="1.5" class="text-brand-terracotta-accent" />
        <span class="text-[15px] font-semibold text-ink-inverse">Nata Raksa v2.1</span>
      </div>
      <nav aria-label="Navigasi utama" class="flex-1 space-y-1 p-3">
        <a
          href="#tenants"
          class="flex min-h-touch-min items-center gap-3 rounded-control bg-brand-deep-pine px-3 text-sm font-semibold text-ink-inverse"
        >
          <Building2 :size="16" :stroke-width="1.5" />
          Tenants &amp; Outlet
        </a>
      </nav>
    </aside>

    <div class="flex min-w-0 flex-1 flex-col">
      <header class="flex h-14 items-center justify-between border-b border-border-hairline bg-surface-white px-6">
        <span class="text-sm font-semibold text-ink-secondary">Operasional Pilot Bali (WITA)</span>
        <NrStatusPill tone="safe" label="RLS Active" />
      </header>
      <main class="mx-auto w-full max-w-[1440px] flex-1 p-6">
        <TenantsPage />
      </main>
    </div>
  </div>
</template>
