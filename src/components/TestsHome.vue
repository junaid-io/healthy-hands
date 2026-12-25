<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { app, painStop } from '../state';
import { db, type HandSide } from '../engine/storage';
import { CHECKS, headline, nextCheck, progressFor, startOfDay, type CheckId, type Progress } from '../engine/progress';
import DiscomfortSlider from './DiscomfortSlider.vue';
import HandProgress from './HandProgress.vue';

const SIDES: HandSide[] = ['left', 'right'];
const progress = ref<Progress>({ left: [], right: [] });
const picked = ref<CheckId>('checkin');
const loaded = ref(false);

onMounted(async () => {
  const since = startOfDay();
  const [runs, logs] = await Promise.all([
    db.motorRuns.where('createdAt').aboveOrEqual(since).toArray(),
    db.painLogs.where('createdAt').aboveOrEqual(since).toArray(),
  ]);
  progress.value = progressFor(runs, logs, since);
  const next = nextCheck(progress.value, app.hand);
  if (next) {
    app.hand = next.hand;
    picked.value = next.id;
  }
  loaded.value = true;
});

const current = computed(() => CHECKS.find((c) => c.id === picked.value)!);
const isDone = (h: HandSide, id: CheckId) => progress.value[h].includes(id);
const isPicked = (h: HandSide, id: CheckId) => app.hand === h && picked.value === id;
const states = (h: HandSide) => CHECKS.map((c) => (isDone(h, c.id) ? 'done' : isPicked(h, c.id) ? 'next' : 'todo'));
const word = (h: HandSide, id: CheckId) => (isDone(h, id) ? 'Done' : isPicked(h, id) ? 'Next' : 'To do');

function pick(h: HandSide, id: CheckId) {
  app.hand = h;
  picked.value = id;
}
function start() {
  if (picked.value === 'checkin') app.view = 'checkin';
  else app.testTab = picked.value;
  window.scrollTo(0, 0);
}
</script>

<template>
  <div v-if="loaded" class="grid gap-x-12 gap-y-7 lg:grid-cols-2">
    <section class="panel flex flex-col justify-between gap-5 overflow-hidden px-5 pt-6 md:px-8 md:pt-8" aria-label="Today's progress">
      <div>
        <h1 class="text-balance text-3xl font-bold md:text-4xl">{{ headline(progress, app.hand) }}</h1>
        <p class="mt-2 text-panel-fg">Each finger is one check. It fills in when you finish it today.</p>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div v-for="h in SIDES" :key="h" class="text-center">
          <p class="font-semibold">{{ h === 'left' ? 'Left hand' : 'Right hand' }}</p>
          <p class="num text-sm text-panel-fg">{{ progress[h].length }} of 5 done</p>
          <HandProgress :side="h" :states="states(h)" class="mx-auto mt-2 max-w-[210px]" />
        </div>
      </div>
    </section>

    <div class="space-y-7">
      <section aria-live="polite">
        <h2 class="text-2xl">{{ current.name }}, {{ app.hand }} hand</h2>
        <p class="mt-1.5 max-w-prose text-muted">{{ current.about }}</p>
        <div class="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
          <button type="button" class="btn-primary btn-lg max-sm:w-full" :disabled="painStop && picked !== 'checkin'" @click="start">
            {{ isDone(app.hand, picked) ? 'Do it again' : 'Start' }}
          </button>
          <span class="text-sm text-muted">{{ isDone(app.hand, picked) ? 'Done today' : current.time }}</span>
        </div>
      </section>

      <table class="w-full">
        <caption class="sr-only">Choose a check and a hand</caption>
        <thead class="text-sm text-muted">
          <tr>
            <th class="sr-only">Check</th>
            <th class="w-24 pb-1 font-normal" scope="col">Left</th>
            <th class="w-24 pb-1 font-normal" scope="col">Right</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in CHECKS" :key="c.id" class="border-t border-line">
            <th scope="row" class="text-left font-semibold">{{ c.name }}</th>
            <td v-for="h in SIDES" :key="h" class="p-1">
              <button
                type="button"
                class="min-h-11 w-full rounded-xl border-2 text-sm font-semibold transition-colors hover:bg-raised"
                :class="[isPicked(h, c.id) ? 'border-sage' : 'border-transparent', isDone(h, c.id) ? 'text-sage' : isPicked(h, c.id) ? 'text-fg' : 'text-muted']"
                :aria-pressed="isPicked(h, c.id)"
                :aria-label="`${c.name}, ${h} hand, ${isDone(h, c.id) ? 'done' : 'to do'}`"
                @click="pick(h, c.id)"
              >
                {{ word(h, c.id) }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>

      <DiscomfortSlider />
    </div>
  </div>
</template>
