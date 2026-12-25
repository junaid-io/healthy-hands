<script setup lang="ts">
import { app, painStop, painLabel, PAIN_STOP } from '../state';
</script>

<template>
  <div>
    <label for="pain" class="flex items-baseline justify-between gap-4 font-semibold">
      <span>Any discomfort right now?</span>
      <output for="pain" class="num shrink-0" :class="painStop ? 'text-clay' : 'text-sage'">{{ app.pain }}/10 {{ painLabel }}</output>
    </label>
    <input id="pain" v-model.number="app.pain" type="range" min="0" max="10" :class="painStop && '!accent-clay'" />
    <p v-if="painStop" class="text-sm text-clay" role="status">
      Tests pause at {{ PAIN_STOP }}/10. Rest your hand, or
      <button type="button" class="link text-clay" @click="app.view = 'breathe'">take a breathing break</button>
    </p>
  </div>
</template>
