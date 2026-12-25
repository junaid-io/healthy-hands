<script setup lang="ts">
/** One report row: include checkbox and title on the left, content on the right. */
defineProps<{ title: string; available: boolean; todo?: string }>();
const on = defineModel<boolean>({ required: true });
defineEmits<{ doIt: [] }>();
</script>

<template>
  <section class="grid gap-x-10 gap-y-3 py-5 md:grid-cols-[200px_1fr]">
    <label class="flex min-h-11 items-start gap-3 max-md:items-center" :class="available ? 'cursor-pointer' : 'cursor-not-allowed text-muted'">
      <input
        type="checkbox"
        class="h-5 w-5 shrink-0 accent-sage md:mt-0.5"
        :checked="available && on"
        :disabled="!available"
        @change="on = ($event.target as HTMLInputElement).checked"
      />
      <span class="font-semibold">{{ title }}</span>
    </label>
    <div v-if="available" class="min-w-0 transition-opacity" :class="on ? '' : 'opacity-40'">
      <slot />
    </div>
    <div v-else class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
      <span>{{ todo ?? 'Not done yet.' }}</span>
      <button type="button" class="link" @click="$emit('doIt')">Do it now</button>
    </div>
  </section>
</template>
