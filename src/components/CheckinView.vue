<script setup lang="ts">
import { reactive, ref } from 'vue';
import { app } from '../state';
import { db } from '../engine/storage';
import { SCALES, SURVEY_GROUPS, answeredCount, type SurveyAnswers } from '../engine/checkinSurvey';
import { REGIONS } from '../engine/regions';
import HandMap from './HandMap.vue';
import HandSwitch from './HandSwitch.vue';
import DiscomfortSlider from './DiscomfortSlider.vue';

const SYMPTOMS = ['Pain', 'Aching', 'Stiffness', 'Numbness', 'Tingling', 'Weakness', 'Swelling', 'Clicking'];
const TRIGGERS = ['Typing', 'Mouse', 'Phone', 'Gripping', 'Lifting', 'Writing', 'Gaming', 'Cold', 'Night'];

const regions = ref<string[]>([]);
const symptoms = ref<string[]>([]);
const triggers = ref<string[]>([]);
const answers = reactive<SurveyAnswers>({});
const note = ref('');
const savedMsg = ref('');

const toggle = (list: string[], v: string) => {
  const i = list.indexOf(v);
  if (i >= 0) list.splice(i, 1);
  else list.push(v);
};

/** Tap an answer again to clear it. */
function answer(id: string, v: number) {
  if (answers[id] === v) delete answers[id];
  else answers[id] = v;
}

/** Bars fill up to the chosen answer, warmer as it gets worse. */
const HEAT = ['sage', 'heat-1', 'heat-2', 'heat-3', 'clay'];
const heat = (v: number, at = v) => `rgb(var(--${HEAT[v]}) / ${at === v ? 1 : 0.3})`;

function backToTests() {
  app.testTab = null;
  app.view = 'tests';
  window.scrollTo(0, 0);
}

async function save() {
  const n = answeredCount(answers);
  await db.painLogs.add({
    createdAt: Date.now(),
    hand: app.hand,
    painLevel: app.pain,
    regions: [...regions.value],
    symptoms: [...symptoms.value],
    triggers: [...triggers.value],
    note: note.value.trim() || undefined,
    survey: n ? { ...answers } : undefined,
  });
  savedMsg.value = `Saved: ${app.hand} hand, discomfort ${app.pain}/10${n ? `, ${n} of 8 questions` : ''}.`;
  regions.value = [];
  symptoms.value = [];
  triggers.value = [];
  note.value = '';
  for (const k of Object.keys(answers)) delete answers[k];
}
</script>

<template>
  <div class="grid gap-x-12 gap-y-7 lg:grid-cols-[340px_1fr]">
    <section class="panel self-start px-5 py-6 lg:sticky lg:top-6" aria-labelledby="where">
      <h1 id="where" class="text-2xl font-bold">Where does it hurt?</h1>
      <p class="mt-1 text-panel-fg">Tap the sore parts, palm side.</p>
      <HandSwitch class="mt-3 !border-panel-mid" />
      <div class="mt-4 flex items-center gap-4">
        <HandMap v-model="regions" :side="app.hand" class="min-w-0 flex-1" />
        <div class="flex w-32 shrink-0 flex-col gap-1">
          <button
            v-for="r in REGIONS"
            :key="r.id"
            type="button"
            class="min-h-11 rounded-full border px-2 text-sm font-semibold transition-colors"
            :class="regions.includes(r.id) ? 'border-clay bg-clay text-ink' : 'border-panel-mid hover:border-sage'"
            :aria-pressed="regions.includes(r.id)"
            @click="toggle(regions, r.id)"
          >
            {{ r.label }}
          </button>
        </div>
      </div>
    </section>

    <div class="space-y-8">
      <DiscomfortSlider />

      <fieldset>
        <legend class="mb-3 text-xl font-semibold">What do you notice?</legend>
        <div class="flex flex-wrap gap-2 max-sm:grid max-sm:grid-cols-2">
          <button v-for="s in SYMPTOMS" :key="s" type="button" class="chip" :aria-pressed="symptoms.includes(s)" @click="toggle(symptoms, s)">{{ s }}</button>
        </div>
      </fieldset>
      <fieldset>
        <legend class="mb-3 text-xl font-semibold">What makes it worse?</legend>
        <div class="flex flex-wrap gap-2 max-sm:grid max-sm:grid-cols-3">
          <button v-for="t in TRIGGERS" :key="t" type="button" class="chip" :aria-pressed="triggers.includes(t)" @click="toggle(triggers, t)">{{ t }}</button>
        </div>
      </fieldset>

      <section class="space-y-5" aria-labelledby="survey-title">
        <div>
          <h2 id="survey-title" class="text-xl">In the past week</h2>
          <p class="hint mt-1">Optional. Further right means worse. Tap again to clear.</p>
        </div>
        <div v-for="g in SURVEY_GROUPS" :key="g.label">
          <p class="pb-2 text-sm text-muted">{{ g.label }}</p>
          <div v-for="item in g.items" :key="item.id" class="border-t border-line pb-4 pt-3">
            <div class="flex items-baseline justify-between gap-4">
              <span :id="`q-${item.id}`" class="font-semibold">{{ item.q }}</span>
              <span class="shrink-0 text-sm font-semibold sm:hidden" :class="answers[item.id] == null && 'text-muted'" :style="answers[item.id] == null ? {} : { color: heat(answers[item.id]) }">
                {{ answers[item.id] == null ? 'Not answered' : SCALES[item.scale][answers[item.id]] }}
              </span>
            </div>
            <div class="mt-2 grid grid-cols-5 gap-1.5" role="radiogroup" :aria-labelledby="`q-${item.id}`">
              <button
                v-for="(label, v) in SCALES[item.scale]"
                :key="label"
                type="button"
                role="radio"
                :aria-checked="answers[item.id] === v"
                :aria-label="label"
                class="min-h-11 rounded-lg border text-sm transition-colors"
                :class="answers[item.id] === v ? 'font-semibold text-ink' : v < (answers[item.id] ?? -1) ? 'text-fg' : 'border-line text-muted hover:border-muted hover:text-fg'"
                :style="v <= (answers[item.id] ?? -1) ? { background: heat(answers[item.id], v), borderColor: heat(answers[item.id]) } : {}"
                @click="answer(item.id, v)"
              >
                <span class="max-sm:hidden">{{ label }}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <label class="block">
        <span class="mb-2 block text-sm text-muted">Note (optional)</span>
        <textarea v-model="note" rows="2" class="w-full rounded-xl border border-line bg-transparent px-3 py-2 text-base" placeholder="When it started, what helped" />
      </label>

      <div>
        <button type="button" class="btn-primary btn-lg max-sm:w-full" @click="save">Save check-in</button>
        <p v-if="savedMsg" class="mt-2 text-sm text-sage" role="status">
          {{ savedMsg }}
          <button type="button" class="link ml-1" @click="backToTests">Back to all tests</button>
        </p>
      </div>
    </div>
  </div>
</template>
