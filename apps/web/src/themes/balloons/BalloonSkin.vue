<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import { Mark } from '@game/engine';

import type { PieceSkinProps } from '../types';
import { BALLOONS_PALETTE } from './palette';
import { useSound } from './sound';
import { useMotionReduced } from '../../composables/useMotionReduced';

const { width, height, state, paletteIndex, highlighted, mistake } = defineProps<PieceSkinProps>();

/** Drawing units per grid cell; the SVG scales to whatever size the parent gives it. */
const UNIT = 40;
/** Room under the balloon body for the knot and the string. */
const KNOT_AREA = 14;
const BODY_INSET = 4;
const BODY_TOP = 3;
const SHARD_COUNT = 6;

type Transition = 'burst' | 'inflate' | null;

const playSound = useSound();
const isReduced = useMotionReduced();
const transition = ref<Transition>(null);

const boxWidth = computed(() => width * UNIT);
const boxHeight = computed(() => height * UNIT);
const bodyWidth = computed(() => boxWidth.value - BODY_INSET * 2);
const bodyHeight = computed(() => boxHeight.value - BODY_TOP - KNOT_AREA);
const bodyBottom = computed(() => BODY_TOP + bodyHeight.value);
const centerX = computed(() => boxWidth.value / 2);
const centerY = computed(() => BODY_TOP + bodyHeight.value / 2);
const cornerRadius = computed(() => Math.min(bodyWidth.value, bodyHeight.value) * 0.45);
const fill = computed(() => BALLOONS_PALETTE[paletteIndex % BALLOONS_PALETTE.length]);
const isRemoved = computed(() => state === Mark.REMOVED);
const isKept = computed(() => state === Mark.KEPT);
const showBody = computed(() => !isRemoved.value || transition.value === 'burst');
const knotPoints = computed(() => {
  const [x, y] = [centerX.value, bodyBottom.value];
  return `${x - 3},${y + 5} ${x + 3},${y + 5} ${x},${y - 1}`;
});
const stringPath = computed(() => {
  const [x, y] = [centerX.value, bodyBottom.value + 5];
  return `M${x} ${y} Q${x + 5} ${y + 3} ${x} ${y + 5} T${x + 1} ${boxHeight.value - 1}`;
});
const scrapTransform = computed(
  () => `translate(${centerX.value} ${centerY.value + bodyHeight.value * 0.2})`,
);
const badgeTransform = computed(() => `translate(${boxWidth.value - 20} 2)`);
const shards = computed(() =>
  Array.from({ length: SHARD_COUNT }, (_, index) => {
    const angle = (index / SHARD_COUNT) * 2 * Math.PI + Math.PI / 6;
    const reachX = Math.cos(angle) * (bodyWidth.value / 2 + 6);
    const reachY = Math.sin(angle) * (bodyHeight.value / 2 + 6);
    return { index, style: { '--shard-x': `${reachX}px`, '--shard-y': `${reachY}px` } };
  }),
);

watch(
  () => state,
  (next, previous) => {
    if (next === Mark.REMOVED) {
      transition.value = 'burst';
      playSound('pop');
    } else {
      transition.value = previous === Mark.REMOVED ? 'inflate' : null;
    }
  },
);
</script>

<template>
  <svg
    :class="['balloon-skin', { 'balloon-skin--reduced': isReduced }]"
    :viewBox="`0 0 ${boxWidth} ${boxHeight}`"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <g
      v-if="showBody"
      :class="['lift', { 'lift--hoverable': !isRemoved }]"
    >
      <g :class="['body', transition && `body--${transition}`]">
        <path
          :d="stringPath"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          vector-effect="non-scaling-stroke"
        />
        <polygon
          :points="knotPoints"
          fill="currentColor"
        />
        <rect
          :x="BODY_INSET"
          :y="BODY_TOP"
          :width="bodyWidth"
          :height="bodyHeight"
          :rx="cornerRadius"
          :fill="fill"
          stroke="currentColor"
          stroke-width="2"
          vector-effect="non-scaling-stroke"
        />
        <path
          :d="`M${BODY_INSET + cornerRadius * 0.45} ${BODY_TOP + cornerRadius * 0.9} q0 -${cornerRadius * 0.4} ${cornerRadius * 0.4} -${cornerRadius * 0.5}`"
          fill="none"
          stroke="#fff"
          stroke-opacity="0.75"
          stroke-width="3"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
        />
        <circle
          v-if="isKept"
          :cx="centerX"
          :cy="centerY"
          r="7"
          fill="#111827"
          stroke="#fff"
          stroke-width="2.5"
          vector-effect="non-scaling-stroke"
        />
      </g>
    </g>
    <g
      v-if="isRemoved"
      :class="['leftover', { 'leftover--settling': transition === 'burst' }]"
    >
      <rect
        :x="BODY_INSET"
        :y="BODY_TOP"
        :width="bodyWidth"
        :height="bodyHeight"
        :rx="cornerRadius"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-dasharray="5 4"
        vector-effect="non-scaling-stroke"
      />
      <path
        :transform="scrapTransform"
        d="M-7 2 L-3 -4 L1 -1 L4 -5 L7 2 L2 5 L-3 4 Z"
        :fill="fill"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linejoin="round"
        vector-effect="non-scaling-stroke"
      />
    </g>
    <g
      v-if="transition === 'burst'"
      :transform="`translate(${centerX} ${centerY})`"
    >
      <rect
        v-for="shard in shards"
        :key="shard.index"
        class="shard"
        :style="shard.style"
        x="-2.5"
        y="-2.5"
        width="5"
        height="5"
        :fill="fill"
        stroke="currentColor"
        stroke-width="1"
        vector-effect="non-scaling-stroke"
      />
    </g>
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
/* Animation lengths add up to the theme's `removeAnimationMs` (450). */
.balloon-skin {
  overflow: visible;
}

.lift,
.body,
.leftover,
.shard {
  transform-box: fill-box;
  transform-origin: center;
}

@media (hover: hover) and (pointer: fine) {
  .balloon-skin:not(.balloon-skin--reduced):hover .lift--hoverable {
    transform: translateY(-2px);
  }

  .lift {
    transition: transform 120ms ease-out;
  }
}

.body--burst {
  animation: burst-body 450ms ease-in forwards;
}

.body--inflate {
  animation: inflate 150ms ease-out;
}

.leftover--settling {
  animation: fade-in 150ms 300ms backwards;
}

.shard {
  opacity: 0;
  animation: shard-fly 330ms 120ms ease-out both;
}

.balloon-skin--reduced .body--burst {
  animation: fade-out 120ms linear forwards;
}

.balloon-skin--reduced .body--inflate {
  animation: fade-in 120ms linear;
}

.balloon-skin--reduced .leftover--settling {
  animation: fade-in 120ms linear;
}

.balloon-skin--reduced .shard {
  display: none;
}

@keyframes burst-body {
  0% {
    transform: scale(1);
    opacity: 1;
  }
  27% {
    transform: scale(1.1);
    opacity: 1;
  }
  100% {
    transform: scale(0);
    opacity: 0;
  }
}

@keyframes inflate {
  from {
    transform: scale(0.5);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}

@keyframes shard-fly {
  from {
    transform: translate(0, 0) scale(1);
    opacity: 1;
  }
  to {
    transform: translate(var(--shard-x), var(--shard-y)) scale(0.4);
    opacity: 0;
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

@keyframes fade-out {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
</style>
