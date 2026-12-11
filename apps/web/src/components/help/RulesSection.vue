<script setup lang="ts">
import { computed } from 'vue';

import type { LineEval } from '@game/engine';

import { useTheme } from '../../composables/useTheme';
import ClueCell from '../board/ClueCell.vue';
import { capitalize } from '../board/boardLabels';

interface LegendEntry {
  kind: string;
  /** Read out in place of the drawn clue, which would say "Row 1: needs 4 squares, …". */
  name: string;
  line: LineEval;
  meaning: string;
}

const { strings } = useTheme();

/** A row clue with target 4, as the board would draw it for these counts. */
function sampleLine(standing: number, kept: number, status: LineEval['status']): LineEval {
  return {
    line: { axis: 'row', index: 0 },
    target: 4,
    standing,
    kept,
    unknown: standing - kept,
    status,
    broken: status === 'under' || kept > 4,
  };
}

const rules = computed<string[]>(() => {
  const { piece, pieces, remove } = strings.value;
  return [
    `${capitalize(pieces)} fill the whole grid. Each one is a rectangle, 1 to 4 squares on a side.`,
    `The number beside a row or above a column says how many of its squares should still have a ${piece} on them when you finish.`,
    `A long ${piece} counts for more along its length. A ${piece} 3 wide adds 3 to its row, but only 1 to each column it crosses.`,
    `${capitalize(remove)} ${pieces} until every number is met exactly. That's the solve.`,
    `Tap or click to ${remove} a ${piece}, and again to bring it back. Long-press or right-click to mark one you're sure stays. Marking is optional.`,
    'Every puzzle has one answer, and you can always reason your way there. No guessing needed.',
  ];
});

/** What each clue look says (PLAN §6.5), drawn with the board's own clue component. */
const legend = computed<LegendEntry[]>(() => {
  const { pieces, remove, removed, kept } = strings.value;
  return [
    {
      kind: 'over',
      name: 'Too many',
      line: sampleLine(6, 0, 'over'),
      meaning: `2 squares too many still standing. ${capitalize(remove)} more. This is normal while you play.`,
    },
    {
      kind: 'exact',
      name: 'Exact',
      line: sampleLine(4, 0, 'exact'),
      meaning: 'Exactly right. This line is done.',
    },
    {
      kind: 'under',
      name: 'Too few',
      line: sampleLine(3, 0, 'under'),
      meaning: `1 square short. You ${removed} one too many here, so bring one back.`,
    },
    {
      kind: 'brokenKept',
      name: 'Kept too many',
      line: sampleLine(6, 5, 'over'),
      meaning: `Your ${kept} ${pieces} already cover more than 4 squares. Nothing you ${remove} can fix it: one keep mark is wrong.`,
    },
  ];
});
</script>

<template>
  <section
    id="rules"
    class="rules"
    aria-labelledby="rules-title"
  >
    <h2
      id="rules-title"
      tabindex="-1"
    >
      Rules
    </h2>
    <ol class="rule-list">
      <li
        v-for="rule in rules"
        :key="rule"
      >
        {{ rule }}
      </li>
    </ol>
    <h3>What the numbers show</h3>
    <dl class="legend">
      <div
        v-for="entry in legend"
        :key="entry.kind"
        class="legend-entry"
      >
        <dt>
          <span
            class="legend-clue"
            aria-hidden="true"
          >
            <ClueCell :line="entry.line" />
          </span>
          <span class="visually-hidden">{{ entry.name }}</span>
        </dt>
        <dd>{{ entry.meaning }}</dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.rules {
  scroll-margin-top: 1rem;
}

h2 {
  margin: 0;
  font-size: var(--text-section);
}

h3 {
  margin: 1.5rem 0 0;
  font-size: 1.1875rem;
}

.rule-list {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  margin: 0.75rem 0 0;
  padding: 0;
  list-style: none;
  counter-reset: rule;
}

/* The number sits in a round accent chip; the list keeps its numbering for screen readers. */
.rule-list li {
  display: flex;
  gap: 0.75rem;
  line-height: 1.45;
  counter-increment: rule;
}

.rule-list li::before {
  content: counter(rule);
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 1.75rem;
  height: 1.75rem;
  box-sizing: border-box;
  border: var(--border);
  border-radius: 50%;
  background: var(--color-accent);
  font-size: 0.875rem;
  font-weight: 700;
}

.legend {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  margin: 0.625rem 0 0;
}

.legend-entry {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.legend dt {
  flex: none;
}

.legend dd {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.4;
}

/* The clue component sizes its text from `--cell`; 44 px matches the design's legend boxes. */
.legend-clue {
  --cell: 44px;

  display: grid;
  width: 2.75rem;
  height: 2.75rem;
}
</style>
