<script setup lang="ts">
import { app } from '../state';
</script>

<template>
  <div class="pill-group" role="radiogroup" aria-label="Hand being tested">
    <button v-for="h in (['left', 'right'] as const)" :key="h" type="button" role="radio" :aria-checked="app.hand === h" @click="app.hand = h">
      {{ h === 'left' ? 'Left hand' : 'Right hand' }}
    </button>
  </div>
</template>
