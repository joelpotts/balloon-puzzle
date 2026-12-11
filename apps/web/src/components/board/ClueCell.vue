<script setup lang="ts">
import { computed } from 'vue';

import type { LineEval } from '@game/engine';

import { useTheme } from '../../composables/useTheme';
import { HINT_LABEL_WORDS, clueBadge, clueDisplay, clueLabel, plainClueLabel } from './boardLabels';

interface Props {
  line: LineEval;
  /** The line's id, put on the button as `data-line-id` so the board can move focus between clues. */
  lineId?: number;
  highlighted?: boolean;
  /**
   * Show how the line stands (tag, ink fill, hatching). When false the clue is only its number
   * and a toggle button the player ticks by hand (PLAN §6.5).
   */
  showProgress?: boolean;
  /** The player's own tick; only shown when `showProgress` is false. */
  ticked?: boolean;
  /** The one clue button in the tab order (roving tabindex); only used when `showProgress` is false. */
  tabbable?: boolean;
  /** No ticking (the puzzle is solved); only used when `showProgress` is false. */
  disabled?: boolean;
}

const {
  line,
  lineId = 0,
  highlighted = false,
  showProgress = true,
  ticked = false,
  tabbable = true,
  disabled = false,
} = defineProps<Props>();

const emit = defineEmits<{
  /** The player pressed the clue to tick or untick it. */
  toggle: [lineId: number];
  /** The clue button got focus (a click, a key or a screen reader). */
  clueFocus: [lineId: number];
}>();

const { strings } = useTheme();

const display = computed(() => clueDisplay(line));
const label = computed(() => {
  const text = showProgress ? clueLabel(line, strings.value) : plainClueLabel(line, ticked);
  return highlighted ? `${text}, ${HINT_LABEL_WORDS}` : text;
});
const badge = computed(() => clueBadge(display.value));
const stateClass = computed(() => {
  if (showProgress) {
    return `clue-cell--${display.value.kind}`;
  }
  return ticked ? 'clue-cell--ticked' : 'clue-cell--plain';
});
</script>

<template>
  <div
    v-if="showProgress"
    role="img"
    :class="['clue-cell', stateClass, { 'clue-cell--highlighted': highlighted }]"
    :aria-label="label"
  >
    <span class="clue-box">
      <span class="clue-target">{{ line.target }}</span>
      <span class="clue-badge">{{ badge }}</span>
    </span>
  </div>
  <div
    v-else
    :class="['clue-cell', stateClass, { 'clue-cell--highlighted': highlighted }]"
  >
    <button
      type="button"
      class="clue-box clue-box--button"
      :data-line-id="lineId"
      :aria-pressed="ticked"
      :aria-label="label"
      :tabindex="tabbable ? 0 : -1"
      :disabled="disabled"
      @click="emit('toggle', lineId)"
      @focus="emit('clueFocus', lineId)"
    >
      <span class="clue-target">{{ line.target }}</span>
      <span
        v-if="ticked"
        class="clue-badge"
        aria-hidden="true"
        >✓</span
      >
    </button>
  </div>
</template>

<style scoped>
/*
 * The cell fills its grid track and is a size container; the box inside holds the border, the
 * target and, under it, the status tag. The status never rests on colour: exact is inverted
 * (ink fill), under and kept-too-many are hatched, and each has its own tag.
 *
 * Compact box: when the track is under 32 px in either direction (cells are never under 24 px,
 * the lane is about 22 px there), the margin is 1 px, the border 1 px, the target 10 px and the
 * tag 9 px with a tighter line height. A 22 px lane then leaves 18 px for a 15 px stacked pair.
 */
.clue-cell {
  display: grid;
  container-type: size;
}

.clue-box {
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

@container (height < 32px) or (width < 32px) {
  .clue-box {
    margin: 1px;
    border-width: 1px;
    border-radius: 4px;
    line-height: 0.8;
  }

  .clue-target {
    font-size: 0.625rem;
  }

  .clue-badge {
    font-size: 0.5625rem;
  }
}

/* A clue button without progress: same box, so the ticked look matches "exact" (ink fill and ✓). */
.clue-box--button {
  padding: 0;
  font: inherit;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
}

.clue-box--button:focus-visible {
  outline: 3px solid var(--color-focus);
  outline-offset: 1px;
}

.clue-box--button:disabled {
  cursor: default;
}

.clue-cell--exact .clue-box,
.clue-cell--ticked .clue-box {
  background: var(--color-ink);
  color: var(--color-paper);
}

.clue-cell--under .clue-box,
.clue-cell--brokenKept .clue-box {
  background: var(--hatch-warning);
}

/* Part of the hint: a highlight ring and an ink ring round the box, above its neighbours. */
.clue-cell--highlighted {
  z-index: 2;
}

.clue-cell--highlighted .clue-box {
  box-shadow:
    0 0 0 3px var(--color-highlight),
    0 0 0 5px var(--color-ink);
}
</style>
