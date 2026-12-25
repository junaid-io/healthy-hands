<script setup lang="ts">
import { computed, reactive } from 'vue';
import { app } from '../state';
import type { Device, TestType } from '../engine/storage';
import TestsHome from './TestsHome.vue';
import DiscomfortSlider from './DiscomfortSlider.vue';
import HandSwitch from './HandSwitch.vue';
import BaselineRunner from './BaselineRunner.vue';
import FittsTest from './tests/FittsTest.vue';
import TapTest from './tests/TapTest.vue';
import HoldTest from './tests/HoldTest.vue';
import MirrorGame from './tests/MirrorGame.vue';

const tests = {
  mirror: { title: 'Range of motion', intro: 'How far your fingers, thumb and wrist move, measured on camera.' },
  fitts: { title: 'Control', intro: 'Speed and accuracy on dots that appear at random, three runs for a baseline.', options: [10, 25, 50], unit: 'targets', comp: FittsTest },
  tap: { title: 'Finger endurance', intro: 'How tapping speed holds up from start to finish.', options: [5, 10, 15], unit: 's', comp: TapTest },
  hold: { title: 'Steadiness', intro: 'How steadily you can follow a small, slowly drifting circle, including tremor.', options: [10, 30, 60], unit: 's', comp: HoldTest },
} as const;
type Key = keyof typeof tests;

const setting = reactive<Record<Exclude<Key, 'mirror'>, number>>({ fitts: 10, tap: 15, hold: 10 });
const current = computed(() => (app.testTab ? tests[app.testTab] : null));
const motor = computed(() => (app.testTab && app.testTab !== 'mirror' ? { id: app.testTab, ...tests[app.testTab] } : null));
const devices: Device[] = ['mouse', 'trackpad', 'touch'];
</script>

<template>
  <TestsHome v-if="!current" />
  <div v-else class="space-y-5">
    <button type="button" class="btn-quiet -ml-1 px-1" @click="app.testTab = null">
      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      All tests
    </button>
    <div class="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 !mt-1">
      <div>
        <h1 class="text-3xl">{{ current.title }}</h1>
        <p class="hint mt-1">{{ current.intro }}</p>
      </div>
      <HandSwitch />
    </div>
    <div v-if="motor" class="flex flex-wrap gap-x-8 gap-y-3">
      <div class="flex flex-col gap-1.5">
        <span id="run-length" class="text-sm text-muted">{{ motor.unit === 's' ? 'Seconds per run' : 'Targets per run' }}</span>
        <div class="pill-group" role="radiogroup" aria-labelledby="run-length">
          <button v-for="o in motor.options" :key="o" type="button" role="radio" class="num" :aria-checked="setting[motor.id] === o" @click="setting[motor.id] = o">
            {{ o }}
          </button>
        </div>
      </div>
      <div class="flex flex-col gap-1.5">
        <span id="input-device" class="text-sm text-muted">What are you using?</span>
        <div class="pill-group" role="radiogroup" aria-labelledby="input-device">
          <button v-for="d in devices" :key="d" type="button" role="radio" class="capitalize" :aria-checked="app.device === d" @click="app.device = d">
            {{ d }}
          </button>
        </div>
      </div>
    </div>

    <MirrorGame v-if="!motor" />
    <BaselineRunner v-else :key="motor.id" :title="motor.title" :test="motor.comp" :test-type="motor.id as TestType" :setting="setting[motor.id]" />

    <div class="max-w-md border-t border-line pt-4"><DiscomfortSlider /></div>
  </div>
</template>
