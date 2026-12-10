<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import { Mark } from '@game/engine';

import type { PieceSkinProps } from '../types';
import { useMotionReduced } from '../../composables/useMotionReduced';

// A bubble always has its ink border, so `outlined` changes nothing here.
const { state } = defineProps<PieceSkinProps>();

type Transition = 'press' | 'inflate' | null;

const isReduced = useMotionReduced();
const transition = ref<Transition>(null);

const isRemoved = computed(() => state === Mark.REMOVED);
const isKept = computed(() => state === Mark.KEPT);
// A pressed bubble has no body once the press is over; `PieceView` draws its outline.
const showBody = computed(() => !isRemoved.value || transition.value === 'press');
const bodyClasses = computed(() => ({
  'body--kept': isKept.value,
  [`body--${transition.value}`]: transition.value !== null,
}));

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
  <div
    :class="['bubble-skin', { 'bubble-skin--reduced': isReduced }]"
    aria-hidden="true"
  >
    <div
      v-if="showBody"
      :class="['body', bodyClasses]"
    >
      <span class="shine" />
    </div>
  </div>
</template>

<style scoped>
/* Animation length matches the theme's `removeAnimationMs` (200). */
.bubble-skin {
  position: absolute;
  inset: var(--piece-inset, 3px);
  container-type: size;
}

.body {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  box-sizing: border-box;
  border: 2px solid var(--color-ink);
  border-radius: var(--piece-radius, 999px);
  background: radial-gradient(circle at 35% 35%, #fff 0 3px, #bfe7ff 4px);
}

/* Kept: stripes and a thicker border, so it differs from undecided in grayscale. */
.body--kept {
  border-width: 3px;
  background: repeating-linear-gradient(45deg, #bfe7ff 0 5px, #7fc8f5 5px 10px);
}

.shine {
  position: absolute;
  top: 14%;
  left: 16%;
  width: 26cqmin;
  height: 14cqmin;
  border-radius: 50%;
  background: rgb(255 255 255 / 80%);
  transform: rotate(-30deg);
}

.body--press {
  animation: press 200ms ease-out forwards;
}

.body--inflate {
  animation: inflate 150ms ease-out;
}

.bubble-skin--reduced .body--press {
  animation: fade-out 120ms linear forwards;
}

.bubble-skin--reduced .body--inflate {
  animation: fade-in 120ms linear;
}

@keyframes press {
  from {
    transform: scaleY(1);
    opacity: 1;
  }
  to {
    transform: scaleY(0.3);
    opacity: 0;
  }
}

@keyframes inflate {
  from {
    transform: scaleY(0.3);
    opacity: 0;
  }
  to {
    transform: scaleY(1);
    opacity: 1;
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
