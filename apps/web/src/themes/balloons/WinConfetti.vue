<script setup lang="ts">
import { onMounted } from 'vue';

import { BALLOONS_PALETTE } from './palette';
import { useSound } from './sound';
import { useMotionReduced } from '../../composables/useMotionReduced';

const CONFETTI_COUNT = 14;

const playSound = useSound();
const isReduced = useMotionReduced();

/** Spread evenly across the width; the stagger and size vary with the index, with no randomness. */
const confetti = Array.from({ length: CONFETTI_COUNT }, (_, index) => ({
  index,
  fill: BALLOONS_PALETTE[index % BALLOONS_PALETTE.length],
  style: {
    left: `${((index + 0.5) / CONFETTI_COUNT) * 100}%`,
    animationDelay: `${(index * 97) % 500}ms`,
    '--size': `${1.5 + (index % 3) * 0.5}rem`,
  },
}));

onMounted(() => {
  playSound('win');
});
</script>

<template>
  <div
    v-if="!isReduced"
    class="confetti"
    aria-hidden="true"
  >
    <svg
      v-for="piece in confetti"
      :key="piece.index"
      class="confetti-piece"
      :style="piece.style"
      viewBox="0 0 20 28"
    >
      <path
        d="M10 26 L8 22 L12 22 Z"
        fill="#1f2937"
      />
      <ellipse
        cx="10"
        cy="11"
        rx="8"
        ry="10"
        :fill="piece.fill"
        stroke="#1f2937"
        stroke-width="1.5"
      />
    </svg>
  </div>
</template>

<style scoped>
.confetti {
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: -1;
}

.confetti-piece {
  position: absolute;
  bottom: 0;
  width: var(--size);
  height: calc(var(--size) * 1.4);
  opacity: 0;
  animation: confetti-rise 1.2s ease-out both;
}

@keyframes confetti-rise {
  0% {
    transform: translateY(2rem);
    opacity: 0;
  }
  15% {
    opacity: 1;
  }
  100% {
    transform: translateY(-85vh) rotate(12deg);
    opacity: 0;
  }
}
</style>
