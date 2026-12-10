<script setup lang="ts">
import { computed } from 'vue';

import { Mark } from '@game/engine';

import type { PieceSkinProps } from '../types';

const { state, outlined } = defineProps<PieceSkinProps>();

// A removed piece has no body; `PieceView` draws its outline. Plain has no remove animation.
const isRemoved = computed(() => state === Mark.REMOVED);
const isKept = computed(() => state === Mark.KEPT);
const bodyClasses = computed(() => ({
  'body--kept': isKept.value,
  'body--outlined': outlined,
}));
</script>

<template>
  <div
    v-if="!isRemoved"
    class="plain-skin"
    aria-hidden="true"
  >
    <div :class="['body', bodyClasses]" />
  </div>
</template>

<style scoped>
.plain-skin {
  position: absolute;
  inset: var(--piece-inset, 3px);
}

.body {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  border-radius: var(--piece-radius, 3px);
  background: var(--color-accent);
}

.body--outlined {
  border: 2px solid var(--color-ink);
}

/* Kept: stripes and a thicker border, so it differs from undecided in grayscale. */
.body--kept {
  border: 3px solid var(--color-ink);
  background: repeating-linear-gradient(
    45deg,
    var(--color-accent) 0 5px,
    color-mix(in srgb, var(--color-accent) 55%, var(--color-paper)) 5px 10px
  );
}
</style>
