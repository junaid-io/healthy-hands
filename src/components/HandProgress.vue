<script setup lang="ts">
import { computed } from 'vue';
import { POSES } from '../engine/handPose';
import { convexHull, guideLandmarks } from '../engine/guideHand';

/** Open hand where each finger, thumb first, is one check: filled when done, tinted when chosen. */
const props = defineProps<{ side: 'left' | 'right'; states: ('done' | 'next' | 'todo')[] }>();

const W = 0.215;
const LINE = 0.035;
type P2 = { x: number; y: number };
const str = (a: P2[]) => 'M' + a.map((p) => `${p.x.toFixed(3)} ${p.y.toFixed(3)}`).join('L');
const pts = computed(() => guideLandmarks({ ...POSES[0].guide, thumbOut: 0.42 }, props.side));
const chain = (k: number[]) => str(k.map((i) => pts.value[i]));
const digits = computed(() => [0, 1, 2, 3, 4].map((i) => ({ d: chain([1, 2, 3, 4].map((k) => k + i * 4)), w: i ? W : W * 1.1, state: props.states[i] })));
const palm = computed(() => {
  const P = pts.value;
  const mid = { x: (P[1].x + P[2].x) / 2, y: (P[1].y + P[2].y) / 2 };
  return `${str(convexHull([{ x: -0.22, y: 0 }, { x: 0.22, y: 0 }, P[1], mid, P[5], P[9], P[13], P[17]]))}Z`;
});
const tone = { done: 'stroke-sage', next: 'stroke-panel-mid', todo: 'stroke-panel' } as const;
</script>

<template>
  <svg viewBox="-1.05 -2.2 2.1 2.75" class="block w-full" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <template v-for="(f, i) in digits" :key="i">
      <path :d="f.d" class="stroke-sage" :stroke-width="f.w + LINE * 2" />
      <path :d="f.d" class="transition-[stroke] duration-300" :class="tone[f.state]" :stroke-width="f.w" />
    </template>
    <path d="M-.3 0L-.32 .7M.3 0L.32 .7" class="stroke-sage" :stroke-width="LINE" />
    <path :d="palm" class="fill-sage stroke-sage" :stroke-width="0.17 + LINE * 2" />
    <path d="M-.283 0L-.303 .7L.303 .7L.283 0Z" class="fill-panel" />
    <path :d="palm" class="fill-panel stroke-panel" stroke-width=".17" />
  </svg>
</template>
