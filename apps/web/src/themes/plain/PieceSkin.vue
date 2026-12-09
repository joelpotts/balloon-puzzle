<script setup lang="ts">
import { computed } from 'vue';

import { Mark } from '@game/engine';

import type { PieceSkinProps } from '../types';
import { PLAIN_PALETTE } from './palette';

const { width, height, state, paletteIndex, highlighted, focused } = defineProps<PieceSkinProps>();

const isRemoved = computed(() => state === Mark.REMOVED);
const isKept = computed(() => state === Mark.KEPT);
const fill = computed(() =>
  isRemoved.value ? 'none' : PLAIN_PALETTE[paletteIndex % PLAIN_PALETTE.length],
);
const dash = computed(() => (isRemoved.value ? '6 4' : undefined));
const strokeWidth = computed(() => (highlighted || focused ? 4 : 2));
</script>

<template>
  <svg
    :width="width"
    :height="height"
    :viewBox="`0 0 ${width} ${height}`"
    aria-hidden="true"
  >
    <rect
      x="2"
      y="2"
      :width="width - 4"
      :height="height - 4"
      rx="8"
      :fill="fill"
      stroke="currentColor"
      :stroke-width="strokeWidth"
      :stroke-dasharray="dash"
    />
    <circle
      v-if="isKept"
      :cx="width / 2"
      :cy="height / 2"
      r="6"
      fill="currentColor"
    />
  </svg>
</template>
