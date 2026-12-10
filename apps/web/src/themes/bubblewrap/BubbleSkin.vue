<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import { Mark } from '@game/engine';

import type { PieceSkinProps } from '../types';
import { BUBBLE_PALETTE } from './palette';
import { useMotionReduced } from '../../composables/useMotionReduced';

const { width, height, state, paletteIndex, highlighted, mistake } = defineProps<PieceSkinProps>();

/** Drawing units per grid cell; the SVG scales to whatever size the parent gives it. */
const UNIT = 40;
/** Gap between the piece edge and the bubble, so neighbouring bubbles do not touch. */
const BUBBLE_INSET = 4;
/** Corner radius as a share of the shorter side. */
const CORNER_SHARE = 0.25;
const CREASE_INSET = 10;
/** Where the shine sits inside the bubble, as shares of its width and height. */
const SHINE_X_SHARE = 0.28;
const SHINE_Y_SHARE = 0.25;

type Transition = 'press' | 'inflate' | null;

const isReduced = useMotionReduced();
const transition = ref<Transition>(null);

const boxWidth = computed(() => width * UNIT);
const boxHeight = computed(() => height * UNIT);
const bubbleWidth = computed(() => boxWidth.value - BUBBLE_INSET * 2);
const bubbleHeight = computed(() => boxHeight.value - BUBBLE_INSET * 2);
const centerX = computed(() => boxWidth.value / 2);
const centerY = computed(() => boxHeight.value / 2);
const cornerRadius = computed(() => Math.min(bubbleWidth.value, bubbleHeight.value) * CORNER_SHARE);
const fill = computed(() => BUBBLE_PALETTE[paletteIndex % BUBBLE_PALETTE.length]);
const isRemoved = computed(() => state === Mark.REMOVED);
const isKept = computed(() => state === Mark.KEPT);
const outlineDash = computed(() => (isRemoved.value ? '5 4' : undefined));
const bodyClasses = computed(() => ({
  'body--pressed': isRemoved.value,
  'body--press': transition.value === 'press',
  'body--inflate': transition.value === 'inflate',
}));
const shineX = computed(() => BUBBLE_INSET + bubbleWidth.value * SHINE_X_SHARE);
const shineY = computed(() => BUBBLE_INSET + bubbleHeight.value * SHINE_Y_SHARE);
const badgeTransform = computed(() => `translate(${boxWidth.value - 20} 2)`);

watch(
  () => state,
  (next, previous) => {
    if (next === Mark.REMOVED) {
      transition.value = 'press';
    } else {
      transition.value = previous === Mark.REMOVED ? 'inflate' : null;
    }
  },
);
</script>

<template>
  <svg
    :class="['bubble-skin', { 'bubble-skin--reduced': isReduced }]"
    :viewBox="`0 0 ${boxWidth} ${boxHeight}`"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <g :class="['body', bodyClasses]">
      <rect
        :x="BUBBLE_INSET"
        :y="BUBBLE_INSET"
        :width="bubbleWidth"
        :height="bubbleHeight"
        :rx="cornerRadius"
        :fill="fill"
        fill-opacity="0.55"
        stroke="currentColor"
        stroke-width="2"
        :stroke-dasharray="outlineDash"
        vector-effect="non-scaling-stroke"
      />
      <ellipse
        v-if="!isRemoved"
        class="shine"
        :cx="shineX"
        :cy="shineY"
        :rx="bubbleWidth * 0.14"
        :ry="bubbleHeight * 0.08"
        :transform="`rotate(-35 ${shineX} ${shineY})`"
        fill="#fff"
        fill-opacity="0.8"
      />
      <circle
        v-if="isKept"
        :cx="centerX"
        :cy="centerY"
        r="7"
        fill="#134e4a"
        stroke="#fff"
        stroke-width="2.5"
        vector-effect="non-scaling-stroke"
      />
    </g>
    <line
      v-if="isRemoved"
      class="crease"
      :x1="BUBBLE_INSET + CREASE_INSET"
      :x2="boxWidth - BUBBLE_INSET - CREASE_INSET"
      :y1="centerY"
      :y2="centerY"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      vector-effect="non-scaling-stroke"
    />
    <rect
      v-if="highlighted"
      x="1"
      y="1"
      :width="boxWidth - 2"
      :height="boxHeight - 2"
      rx="10"
      fill="none"
      stroke="var(--accent)"
      stroke-width="4"
      stroke-dasharray="9 5"
      vector-effect="non-scaling-stroke"
    />
    <g
      v-if="mistake"
      class="mistake-badge"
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
/* Animation length matches the theme's `removeAnimationMs` (200). */
.bubble-skin {
  overflow: visible;
}

.body {
  transform-box: fill-box;
  transform-origin: center;
}

/* Pressed bubbles keep 30% of their height. */
.body--pressed {
  transform: scaleY(0.3);
}

.body--press {
  animation: press 200ms ease-out forwards;
}

.body--inflate {
  animation: inflate 150ms ease-out;
}

.bubble-skin--reduced .body--press,
.bubble-skin--reduced .body--inflate {
  animation: fade-in 120ms linear;
}

@keyframes press {
  from {
    transform: scaleY(1);
  }
  to {
    transform: scaleY(0.3);
  }
}

@keyframes inflate {
  from {
    transform: scaleY(0.3);
  }
  to {
    transform: scaleY(1);
  }
}

@keyframes fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
</style>
