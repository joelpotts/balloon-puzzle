<script setup lang="ts">
import { computed } from 'vue';

import { useTheme } from '../../composables/useTheme';
import { capitalize, clueBadge } from '../board/boardLabels';
import type { ClueDisplay } from '../board/boardLabels';
import ShortcutList from '../ShortcutList.vue';

interface LegendEntry {
  display: ClueDisplay;
  meaning: string;
}

const { strings } = useTheme();

/** What the corner of a clue says (PLAN §6.5), drawn with the same text the board uses. */
const legend = computed<LegendEntry[]>(() => [
  {
    display: { kind: 'over', delta: 2 },
    meaning: `2 squares too many are still standing: ${strings.value.remove} more.`,
  },
  {
    display: { kind: 'exact', delta: 0 },
    meaning: 'Exactly right.',
  },
  {
    display: { kind: 'under', delta: 2 },
    meaning: `2 squares too few are standing: too many ${strings.value.pieces} are ${strings.value.removed}.`,
  },
  {
    display: { kind: 'brokenKept', delta: 1 },
    meaning: `The ${strings.value.pieces} marked ${strings.value.kept} already cover too many squares.`,
  },
]);
</script>

<template>
  <section
    class="rules"
    aria-labelledby="rules-title"
  >
    <h2 id="rules-title">Rules</h2>
    <p>
      The grid is filled with {{ strings.pieces }} of different sizes. Each row and column has a
      number: how many of its squares must still be covered by standing {{ strings.pieces }} when
      you finish.
    </p>
    <p>
      A {{ strings.piece }} counts every square it covers in a line, so a long one counts more in
      its own row than in each column it crosses.
    </p>
    <p>
      {{ capitalize(strings.remove) }} {{ strings.pieces }} until every number is exactly right.
      Click or tap to {{ strings.remove }}; long-press or right-click to mark one you're sure should
      stay.
    </p>
    <p>Every puzzle has exactly one solution, and you never need to guess.</p>
    <h3>What the numbers show</h3>
    <ul class="legend">
      <li
        v-for="entry in legend"
        :key="entry.display.kind"
      >
        <span class="legend-badge">{{ clueBadge(entry.display) }}</span>
        {{ entry.meaning }}
      </li>
    </ul>
    <h3>Keyboard</h3>
    <ShortcutList />
  </section>
</template>

<style scoped>
h2,
h3 {
  margin-top: 0;
}

.legend {
  padding-left: 0;
  list-style: none;
}

.legend li {
  margin-bottom: 0.25rem;
}

.legend-badge {
  display: inline-block;
  min-width: 3.5rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
</style>
