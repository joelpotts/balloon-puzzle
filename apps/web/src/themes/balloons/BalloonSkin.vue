<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import { Mark } from '@game/engine';

import type { PieceSkinProps } from '../types';
import { useSound } from './sound';
import { useMotionReduced } from '../../composables/useMotionReduced';

const { state, outlined } = defineProps<PieceSkinProps>();

const SHARD_COUNT = 6;
/** How far a shard flies, as a share of the piece's width and height. */
const SHARD_REACH_PERCENT = 55;

type Transition = 'burst' | 'inflate' | null;

const playSound = useSound();
const isReduced = useMotionReduced();
const transition = ref<Transition>(null);

const isRemoved = computed(() => state === Mark.REMOVED);
const isKept = computed(() => state === Mark.KEPT);
// A removed piece has no body once the burst is over; `PieceView` draws its outline.
const showBody = computed(() => !isRemoved.value || transition.value === 'burst');
const bodyClasses = computed(() => ({
  'body--kept': isKept.value,
  'body--outlined': outlined,
  [`body--${transition.value}`]: transition.value !== null,
}));
const shards = computed(() =>
  Array.from({ length: SHARD_COUNT }, (_, index) => {
    const angle = (index / SHARD_COUNT) * 2 * Math.PI + Math.PI / 6;
    return {
      index,
      style: {
        '--shard-x': String(Math.round(Math.cos(angle) * SHARD_REACH_PERCENT)),
        '--shard-y': String(Math.round(Math.sin(angle) * SHARD_REACH_PERCENT)),
      },
    };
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
  <div
    :class="['balloon-skin', { 'balloon-skin--reduced': isReduced }]"
    aria-hidden="true"
  >
    <div
      v-if="showBody"
      :class="['lift', { 'lift--hoverable': !isRemoved }]"
    >
      <div :class="['body', bodyClasses]">
        <span class="shine" />
      </div>
    </div>
    <template v-if="transition === 'burst'">
      <span
        v-for="shard in shards"
        :key="shard.index"
        class="shard"
        :style="shard.style"
      />
    </template>
  </div>
</template>

<style scoped>
/* Animation lengths add up to the theme's `removeAnimationMs` (450). */
.balloon-skin {
  position: absolute;
  inset: var(--piece-inset, 3px);
  container-type: size;
}

.lift,
.body {
  width: 100%;
  height: 100%;
}

.body {
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  border-radius: var(--piece-radius, 999px);
  background: var(--color-accent);
}

.body--outlined {
  border: 2px solid var(--color-ink);
}

/* Kept: a striped body with a thicker ink border, so it differs from undecided in grayscale. */
.body--kept {
  border: 3px solid var(--color-ink);
  background: repeating-linear-gradient(
    45deg,
    var(--color-accent) 0 5px,
    color-mix(in srgb, var(--color-accent) 55%, var(--color-paper)) 5px 10px
  );
}

.shine {
  position: absolute;
  top: 14%;
  left: 16%;
  width: 28cqmin;
  height: 16cqmin;
  border-radius: 50%;
  background: color-mix(in srgb, var(--color-paper) 78%, transparent);
  transform: rotate(-30deg);
}

.shard {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 6px;
  height: 6px;
  margin: -3px 0 0 -3px;
  border: 1px solid var(--color-ink);
  background: var(--color-accent);
  opacity: 0;
  animation: shard-fly 330ms 120ms ease-out both;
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

.balloon-skin--reduced .body--burst {
  animation: fade-out 120ms linear forwards;
}

.balloon-skin--reduced .body--inflate {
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
    transform: translate(calc(var(--shard-x) * 1cqw), calc(var(--shard-y) * 1cqh)) scale(0.4);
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
