<script setup lang="ts">
import { computed } from 'vue';

import type { LineEval } from '@game/engine';

import { useTheme } from '../../composables/useTheme';
import { HINT_LABEL_WORDS, clueBadge, clueDisplay, clueLabel } from './boardLabels';

interface Props {
  line: LineEval;
  highlighted?: boolean;
}

const { line, highlighted = false } = defineProps<Props>();

const { strings } = useTheme();

const display = computed(() => clueDisplay(line));
const label = computed(() => {
  const text = clueLabel(line, strings.value);
  return highlighted ? `${text}, ${HINT_LABEL_WORDS}` : text;
});
const badge = computed(() => clueBadge(display.value));
</script>

<template>
  <div
    role="img"
    :class="['clue-cell', `clue-cell--${display.kind}`, { 'clue-cell--highlighted': highlighted }]"
    :aria-label="label"
  >
    <span class="clue-target">{{ line.target }}</span>
    <span class="clue-badge">{{ badge }}</span>
  </div>
</template>

<style scoped>
/* A small box with the target and, under it, the status tag. The status never rests on colour:
   exact is inverted (ink fill), under and kept-too-many are hatched, and each has its own tag. */
.clue-cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  margin: 2px;
  border: var(--border);
  border-radius: 6px;
  background: var(--color-paper);
  color: var(--color-ink);
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.clue-target {
  font-size: clamp(0.6875rem, calc(var(--cell) * 0.37), 1.25rem);
}

.clue-badge {
  font-size: clamp(0.625rem, calc(var(--cell) * 0.27), 0.8125rem);
  white-space: nowrap;
}

.clue-cell--exact {
  background: var(--color-ink);
  color: var(--color-paper);
}

.clue-cell--under,
.clue-cell--brokenKept {
  background: var(--hatch-warning);
}

/* Part of the hint: a highlight ring and an ink ring round the box, above its neighbours. */
.clue-cell--highlighted {
  z-index: 2;
  box-shadow:
    0 0 0 3px var(--color-highlight),
    0 0 0 5px var(--color-ink);
}
</style>
