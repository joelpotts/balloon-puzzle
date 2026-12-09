<script setup lang="ts">
import { computed } from 'vue';

import { Mark } from '@game/engine';

import type { PieceSkinProps } from '../types';
import { PLAIN_PALETTE } from './palette';

const { width, height, state, paletteIndex, highlighted, mistake } = defineProps<PieceSkinProps>();

/** Drawing units per grid cell; the SVG scales to whatever size the parent gives it. */
const UNIT = 40;

const boxWidth = computed(() => width * UNIT);
const boxHeight = computed(() => height * UNIT);
const isRemoved = computed(() => state === Mark.REMOVED);
const isKept = computed(() => state === Mark.KEPT);
const fill = computed(() =>
  isRemoved.value ? 'none' : PLAIN_PALETTE[paletteIndex % PLAIN_PALETTE.length],
);
const dash = computed(() => (isRemoved.value ? '5 4' : undefined));
const strokeWidth = computed(() => (highlighted ? 5 : 2));
const badgeTransform = computed(() => `translate(${boxWidth.value - 20} 2)`);
</script>

<template>
  <svg
    :viewBox="`0 0 ${boxWidth} ${boxHeight}`"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <rect
      x="3"
      y="3"
      :width="boxWidth - 6"
      :height="boxHeight - 6"
      rx="8"
      :fill="fill"
      :class="{ 'skin-highlight': highlighted }"
      stroke="currentColor"
      :stroke-width="strokeWidth"
      :stroke-dasharray="dash"
      vector-effect="non-scaling-stroke"
    />
    <circle
      v-if="isKept"
      :cx="boxWidth / 2"
      :cy="boxHeight / 2"
      r="7"
      fill="currentColor"
    />
    <g
      v-if="mistake"
      class="skin-mistake"
      :transform="badgeTransform"
    >
      <path
        d="M9 1 L18 17 L0 17 Z"
        fill="#fff"
        stroke="currentColor"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <path
        d="M9 6 V12 M9 14 V15"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      />
    </g>
  </svg>
</template>

<style scoped>
.skin-highlight {
  stroke: var(--accent);
}
</style>
