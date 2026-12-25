<script setup lang="ts">
import { app, type View } from './state';
import TestsView from './components/TestsView.vue';
import CheckinView from './components/CheckinView.vue';
import ReportView from './components/ReportView.vue';
import BreatheView from './components/BreatheView.vue';
import AboutPage from './components/AboutPage.vue';

const tabs: { id: View; label: string }[] = [
  { id: 'tests', label: 'Tests' },
  { id: 'checkin', label: 'Check-in' },
  { id: 'report', label: 'Report' },
  { id: 'breathe', label: 'Breathe' },
  { id: 'about', label: 'About' },
];
const base = import.meta.env.BASE_URL;

function open(view: View) {
  if (view === 'tests') app.testTab = null;
  app.view = view;
  window.scrollTo(0, 0);
}
</script>

<template>
  <div class="mx-auto flex min-h-screen max-w-5xl flex-col px-5 sm:px-8">
    <header class="no-print flex items-center gap-x-10 py-3 md:py-5">
      <button type="button" class="flex min-h-11 items-center gap-3" @click="open('tests')">
        <img :src="`${base}logo.png`" alt="" class="h-10 w-10" />
        <span class="text-lg font-bold tracking-tight">Healthy Hands</span>
      </button>
      <!-- One menu: along the top on wide screens, fixed to the bottom edge on phones -->
      <nav
        class="flex gap-1 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:grid max-md:grid-cols-5 max-md:border-t max-md:border-line max-md:bg-ink max-md:px-2 max-md:pb-[max(0.5rem,env(safe-area-inset-bottom))] max-md:pt-1.5"
        aria-label="Sections"
      >
        <button
          v-for="t in tabs"
          :key="t.id"
          type="button"
          class="min-h-12 whitespace-nowrap rounded-full text-[15px] max-[350px]:text-[13px] transition-colors md:min-h-11 md:px-4"
          :class="app.view === t.id ? 'bg-line/70 font-semibold text-fg' : 'text-muted hover:text-fg'"
          :aria-current="app.view === t.id ? 'page' : undefined"
          @click="open(t.id)"
        >
          {{ t.label }}
        </button>
      </nav>
    </header>

    <main class="flex-1 pb-8 md:pt-3">
      <TestsView v-if="app.view === 'tests'" />
      <CheckinView v-else-if="app.view === 'checkin'" />
      <ReportView v-else-if="app.view === 'report'" />
      <BreatheView v-else-if="app.view === 'breathe'" />
      <AboutPage v-else />
    </main>

    <footer class="no-print flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-line py-3 text-sm text-muted max-md:mb-20">
      <span>Not a medical diagnosis. Your data stays on this device.</span>
      <button
        type="button"
        class="inline-flex min-h-11 items-center gap-2 hover:text-fg"
        @click="app.theme = app.theme === 'dark' ? 'light' : 'dark'"
      >
        <svg v-if="app.theme === 'dark'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
        <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />
        </svg>
        {{ app.theme === 'dark' ? 'Light theme' : 'Dark theme' }}
      </button>
    </footer>
  </div>
</template>
