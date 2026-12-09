<script setup lang="ts">
import { computed } from 'vue';

import type { LineEval } from '@game/engine';

import { useTheme } from '../../composables/useTheme';
import { HINT_LABEL_WORDS, clueDisplay, clueLabel } from './boardLabels';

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
const badge = computed(() => {
  const { kind, delta } = display.value;
  if (kind === 'exact') {
    return '✓';
  }
  if (kind === 'over') {
    return `−${delta}`;
  }
  return kind === 'under' ? `⚠ +${delta}` : '⚠';
});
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
.clue-cell {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 0.25rem;
  font-size: max(0.75rem, calc(var(--cell) * 0.45));
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.clue-badge {
  position: absolute;
  top: 0;
  right: 1px;
  font-size: max(0.625rem, calc(var(--cell) * 0.24));
  font-weight: 600;
  white-space: nowrap;
}

.clue-cell--exact {
  color: var(--clue-ok);
}

.clue-cell--under {
  color: var(--clue-bad);
}

.clue-cell--brokenKept {
  color: var(--clue-bad);
  outline: 2px solid var(--clue-bad);
  outline-offset: -2px;
}

.clue-cell--highlighted {
  background: var(--board-bg);
  outline: 3px solid var(--accent);
  outline-offset: -3px;
}
</style>
