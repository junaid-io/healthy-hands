<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { app, report } from '../state';
import { db, type MotorRunRecord, type PainLogRecord } from '../engine/storage';
import { buildFhirR4Bundle } from '../engine/fhir';
import { ASYM_FLAG, buildReport, fmtDate, plainSummary, symptomLines } from '../engine/reportData';
import type { TestTab } from '../state';
import type { SectionId } from '../engine/reportPdf';
import HandMap from './HandMap.vue';
import Sparkline from './Sparkline.vue';
import PoseThumb from './PoseThumb.vue';

const runs = ref<MotorRunRecord[]>([]);
const logs = ref<PainLogRecord[]>([]);
const loaded = ref(false);

async function load() {
  [runs.value, logs.value] = await Promise.all([
    db.motorRuns.orderBy('createdAt').toArray(),
    db.painLogs.orderBy('createdAt').toArray(),
  ]);
  loaded.value = true;
}
onMounted(load);

const m = computed(() => buildReport(runs.value, logs.value));
const symptomText = computed(() => symptomLines(m.value.symptoms, app.pain));
const has = computed(() => ({ ...m.value.has, findings: runs.value.length + logs.value.length > 0 }));

/** The picker starts at today; today itself (or a cleared field) means "not set". */
const setDob = (v: string) => (report.patient.dob = !v || v === today ? '' : v);
const go = (view: 'tests' | 'checkin', tab?: TestTab, hand?: 'right' | 'left') => {
  app.testTab = tab ?? null;
  if (hand) app.hand = hand;
  app.view = view;
  window.scrollTo(0, 0);
};

/* ---------------- PDF and exports ---------------- */

const stamp = () => new Date().toISOString().slice(0, 10);
const today = (() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
})();
const saving = ref(false);
const pdfError = ref('');

async function savePdf() {
  saving.value = true;
  pdfError.value = '';
  try {
    const { buildSummaryPdf } = await import('../engine/reportPdf');
    const include = { ...report.include };
    for (const k of ['findings', 'tests', 'rom', 'symptoms', 'painMap'] as const) include[k] = include[k] && has.value[k];
    const doc = await buildSummaryPdf({ model: m.value, include, patient: report.patient, painNow: app.pain });
    doc.save(`hand-check-summary-${stamp()}.pdf`);
  } catch {
    pdfError.value = 'The PDF could not be created. Try again, or use your browser’s print option.';
  } finally {
    saving.value = false;
  }
}

function download(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
function exportFhir() {
  const control = m.value.tests[0];
  download(`healthy-hands-fhir-${stamp()}.json`, buildFhirR4Bundle({ rightControlAvg: control.rv, leftControlAvg: control.lv, painLevel: app.pain }));
}
function exportAll() {
  download(`healthy-hands-data-${stamp()}.json`, {
    exportedAt: new Date().toISOString(),
    motorRuns: runs.value,
    painLogs: logs.value,
  });
}
async function clearAll() {
  if (!confirm('Delete every test and check-in saved on this device? This cannot be undone.')) return;
  await Promise.all([db.motorRuns.clear(), db.painLogs.clear()]);
  await load();
}

/* ---------------- what the page shows ---------------- */

const SIDES = ['left', 'right'] as const;
const allLines = ref(false);
const summary = computed(() => plainSummary(m.value));
const score = (t: { lv: number | null; rv: number | null }, h: 'left' | 'right') => (h === 'left' ? t.lv : t.rv);
const flagged = (t: { asym: number | null; lower: string | null }, h: string) => t.asym != null && t.asym >= ASYM_FLAG && t.lower === h;
/** Every test with a score, so the headline always has its bar beside it. */
const bars = computed(() => m.value.tests.filter((t) => t.lv != null || t.rv != null));
const trends = computed(() => m.value.tests.filter((t) => t.l.length > 1 || t.r.length > 1));

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
/** A hand that reached every pose is one line until its drawings are asked for. */
const opened = reactive({ left: false, right: false });
const romRows = computed(() =>
  SIDES.filter((h) => m.value.rom[h]).map((h) => {
    const session = m.value.rom[h]!;
    const reached = session.poses.filter((p) => p?.status === 'matched').length;
    return { hand: h, session, all: reached === m.value.poses.length, title: `${WORDS[reached]} of nine poses reached on the ${h}` };
  })
);
const mapHands = computed(() => SIDES.filter((h) => Object.keys(m.value.regionCounts[h]).length));

const sections = computed((): { id: SectionId; name: string; ready: boolean; todo?: () => void }[] => [
  { id: 'patient', name: 'Name and birth date', ready: true },
  { id: 'findings', name: 'Key findings', ready: has.value.findings, todo: () => go('tests') },
  { id: 'tests', name: 'Hand scores', ready: has.value.tests, todo: () => go('tests', 'fitts') },
  { id: 'rom', name: 'Range of motion', ready: has.value.rom, todo: () => go('tests', 'mirror') },
  { id: 'symptoms', name: 'Symptoms', ready: has.value.symptoms, todo: () => go('checkin') },
  { id: 'painMap', name: 'Pain map', ready: has.value.painMap, todo: () => go('checkin') },
  { id: 'questions', name: 'Lines for questions', ready: true },
]);
const takeAway = ref<HTMLElement>();
</script>

<template>
  <div v-if="loaded" class="space-y-9">
    <section class="panel grid items-center gap-x-12 gap-y-7 px-5 py-7 md:px-8 md:py-9" :class="bars.length ? 'lg:grid-cols-[2fr_3fr]' : ''" aria-label="Summary">
      <div>
        <h1 class="text-balance text-3xl font-bold md:text-4xl">{{ summary.title }}</h1>
        <p class="mt-3 max-w-prose text-panel-fg">{{ (allLines ? summary.lines : summary.lines.slice(0, 2)).join(' ') }}</p>
        <button v-if="summary.lines.length > 2" type="button" class="link mr-6 mt-1" :aria-expanded="allLines" @click="allLines = !allLines">
          {{ allLines ? 'Show less' : `Show ${summary.lines.length - 2} more` }}
        </button>
        <button v-if="has.findings" type="button" class="link mt-1 lg:hidden" @click="takeAway?.scrollIntoView({ block: 'start' })">Save a PDF for your doctor</button>
        <button v-else type="button" class="btn-primary btn-lg mt-5" @click="go('tests')">Go to tests</button>
      </div>

      <!-- Scores mirrored around the test name, so the shorter side is the weaker hand -->
      <table v-if="bars.length" class="w-full table-fixed">
        <caption class="caption-bottom pt-2 text-center text-sm text-panel-fg">Scores out of 100 from the latest set</caption>
        <thead>
          <tr>
            <th scope="col" class="pb-1 text-right font-semibold">Left hand</th>
            <th class="w-24 sm:w-28"><span class="sr-only">Test</span></th>
            <th scope="col" class="pb-1 text-left font-semibold">Right hand</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="t in bars" :key="t.id">
            <template v-for="h in SIDES" :key="h">
              <th v-if="h === 'right'" scope="row" class="px-1 text-center text-sm font-semibold">{{ t.name }}</th>
              <td class="py-1.5">
                <div
                  v-if="score(t, h) != null"
                  class="num flex h-10 min-w-11 items-center text-lg font-bold text-ink"
                  :class="[flagged(t, h) ? 'bg-clay' : 'bg-sage', h === 'left' ? 'ml-auto rounded-l-full rounded-r pl-3.5' : 'justify-end rounded-l rounded-r-full pr-3.5']"
                  :style="{ width: `${score(t, h)}%` }"
                >
                  {{ score(t, h) }}
                </div>
                <div v-else :class="h === 'left' && 'text-right'">
                  <button type="button" class="link text-sm" :aria-label="`Test ${t.name}, ${h} hand`" @click="go('tests', t.id as TestTab, h)">Test {{ h }}</button>
                </div>
              </td>
            </template>
          </tr>
        </tbody>
      </table>
    </section>

    <div class="grid gap-x-14 gap-y-10 lg:grid-cols-[1fr_280px]">
      <div class="min-w-0 space-y-9">
        <section v-if="trends.length" aria-labelledby="r-trend">
          <h2 id="r-trend" class="text-2xl">Over time</h2>
          <table class="mt-3 w-full max-w-lg text-sm">
            <thead class="text-left text-muted">
              <tr>
                <th class="pb-1.5 font-normal"><span class="sr-only">Test</span></th>
                <th v-for="h in SIDES" :key="h" class="pb-1.5 font-normal" scope="col">
                  <span class="mr-1.5 inline-block h-2 w-2 rounded-full" :class="h === 'left' ? 'bg-hand-l' : 'bg-hand-r'" />{{ h === 'left' ? 'Left' : 'Right' }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="t in trends" :key="t.id" class="border-t border-line">
                <th scope="row" class="py-2.5 pr-3 text-left font-semibold">{{ t.name }}</th>
                <td v-for="h in SIDES" :key="h" class="py-2.5 pr-3">
                  <Sparkline v-if="(h === 'left' ? t.l : t.r).length > 1" :points="h === 'left' ? t.l : t.r" :color="h === 'left' ? 'hand-l' : 'hand-r'" :label="`${t.name} ${h}`" />
                  <span v-else class="text-muted">One set so far</span>
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <section aria-labelledby="r-rom">
          <h2 v-if="!romRows.length" id="r-rom" class="text-2xl">Range of motion</h2>
          <p v-if="!romRows.length" class="mt-1 text-muted">Not done yet. <button type="button" class="link" @click="go('tests', 'mirror')">Start range of motion</button></p>
          <div v-for="(r, i) in romRows" :key="r.hand" :class="i ? 'mt-6' : ''">
            <div class="flex flex-wrap items-baseline justify-between gap-x-4">
              <h2 :id="i ? undefined : 'r-rom'" class="text-2xl">{{ r.all ? `All nine poses reached on the ${r.hand}` : r.title }}</h2>
              <span class="text-sm text-muted">{{ fmtDate(r.session.date) }}</span>
            </div>
            <button v-if="r.all" type="button" class="link text-sm" :aria-expanded="opened[r.hand]" @click="opened[r.hand] = !opened[r.hand]">
              {{ opened[r.hand] ? 'Hide poses' : 'Show poses' }}
            </button>
            <div v-if="!r.all || opened[r.hand]" class="mt-3 grid grid-cols-5 gap-x-2 gap-y-3 sm:grid-cols-9">
              <PoseThumb v-for="(p, k) in m.poses" :key="p.id" :pose="p" :side="r.hand" :result="r.session.poses[k]" :neutral-pitch="r.session.neutralPitch" />
            </div>
          </div>
          <p v-if="romRows.some((r) => !r.all || opened[r.hand])" class="hint mt-3">Solid hand: your best position. Faint outline: the goal.</p>
          <p v-if="romRows.length === 1" class="mt-1 text-sm text-muted">
            Your {{ romRows[0].hand === 'left' ? 'right' : 'left' }} hand hasn't done this yet.
            <button type="button" class="link" @click="go('tests', 'mirror', romRows[0].hand === 'left' ? 'right' : 'left')">Test {{ romRows[0].hand === 'left' ? 'right' : 'left' }} hand</button>
          </p>
        </section>

        <section aria-labelledby="r-sym">
          <h2 id="r-sym" class="text-2xl">Symptoms, last 30 days</h2>
          <p v-if="!has.symptoms" class="mt-1 text-muted">No check-ins yet. <button type="button" class="link" @click="go('checkin')">Do a check-in</button></p>
          <div v-else class="mt-4 flex flex-wrap items-start gap-x-8 gap-y-5">
            <figure v-for="h in mapHands" :key="h" class="w-24">
              <HandMap :counts="m.regionCounts[h]" :side="h" />
              <figcaption class="hint mt-1 text-center capitalize">{{ h }}</figcaption>
            </figure>
            <div class="min-w-[240px] flex-1 space-y-1.5">
              <p v-for="line in symptomText" :key="line">{{ line }}</p>
            </div>
          </div>
        </section>
      </div>

      <aside ref="takeAway" class="scroll-mt-4" aria-labelledby="r-pdf">
        <h2 id="r-pdf" class="text-2xl">Take it to your doctor</h2>
        <ul class="mt-2">
          <li v-for="s in sections" :key="s.id" class="flex min-h-11 items-center justify-between gap-3">
            <label class="flex min-h-11 flex-1 items-center gap-3" :class="s.ready ? 'cursor-pointer' : 'text-muted'">
              <input type="checkbox" class="h-5 w-5 shrink-0 accent-sage" :checked="s.ready && report.include[s.id]" :disabled="!s.ready" @change="report.include[s.id] = ($event.target as HTMLInputElement).checked" />
              {{ s.name }}
            </label>
            <button v-if="!s.ready" type="button" class="link text-sm" :aria-label="`${s.name}: do it now`" @click="s.todo?.()">Do it now</button>
          </li>
        </ul>

        <div v-if="report.include.patient" class="mt-3 space-y-3">
          <label class="block text-sm text-muted">
            Name
            <input v-model="report.patient.name" type="text" autocomplete="name" class="mt-1 block min-h-11 w-full rounded-lg border border-line bg-transparent px-3 text-base text-fg" />
          </label>
          <label class="block text-sm text-muted">
            Date of birth
            <input
              type="date"
              :value="report.patient.dob || today"
              :max="today"
              min="1900-01-01"
              class="mt-1 block min-h-11 w-full rounded-lg border border-line bg-transparent px-3 text-base"
              :class="report.patient.dob ? 'text-fg' : 'text-muted'"
              @change="setDob(($event.target as HTMLInputElement).value)"
            />
          </label>
          <p class="hint">Saved only on this device. Leave them as they are to fill in by hand.</p>
        </div>

        <button type="button" class="btn-primary btn-lg mt-5 w-full" :disabled="saving" @click="savePdf">{{ saving ? 'Saving…' : 'Save as PDF' }}</button>
        <p v-if="pdfError" class="mt-2 text-sm text-clay" role="alert">{{ pdfError }}</p>

        <div class="mt-5 flex flex-col items-start border-t border-line pt-2 text-sm">
          <button type="button" class="link" @click="exportFhir">Download FHIR record</button>
          <button type="button" class="link" @click="exportAll">Download all data</button>
          <button type="button" class="link !text-clay" @click="clearAll">Delete all data</button>
        </div>
      </aside>
    </div>
  </div>
</template>
