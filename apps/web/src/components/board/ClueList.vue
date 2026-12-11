<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue';

import type { Evaluation } from '@game/engine';

import { useTheme } from '../../composables/useTheme';
import { clueLabel, clueShortStatus, lineName } from './boardLabels';

interface Props {
  evaluation: Evaluation;
  /**
   * Desktop: two lists, Rows and Columns, written out in short text for everyone to read.
   * Otherwise one list that stays out of sight until a keyboard or screen reader is inside it.
   */
  visible?: boolean;
}

const { evaluation, visible = false } = defineProps<Props>();

const { strings } = useTheme();
const list = useTemplateRef<HTMLElement>('list');
/** The one list item that is a tab stop (roving tabindex). */
const activeIndex = ref(0);

const labels = computed(() => evaluation.lines.map((line) => clueLabel(line, strings.value)));

/** One item of the visible lists: the short text shows, the full label is the accessible name. */
interface TextItem {
  key: number;
  name: string;
  status: string;
  label: string;
}

function textItems(axis: 'row' | 'col'): TextItem[] {
  return evaluation.lines.flatMap((line, key) =>
    line.line.axis === axis
      ? [
          {
            key,
            name: `${lineName(line)}:`,
            status: clueShortStatus(line),
            label: labels.value[key] ?? '',
          },
        ]
      : [],
  );
}

const rows = computed(() => textItems('row'));
const columns = computed(() => textItems('col'));

function focusItem(index: number): void {
  const last = labels.value.length - 1;
  activeIndex.value = Math.min(Math.max(index, 0), last);
  list.value?.querySelectorAll<HTMLElement>('li')[activeIndex.value]?.focus();
}

function handleKeydown(event: KeyboardEvent): void {
  const moves: Record<string, number> = {
    ArrowDown: activeIndex.value + 1,
    ArrowUp: activeIndex.value - 1,
    Home: 0,
    End: labels.value.length - 1,
  };
  const target = moves[event.key];
  if (target !== undefined) {
    event.preventDefault();
    focusItem(target);
  }
}
</script>

<template>
  <div
    v-if="visible"
    class="clue-text"
  >
    <ol
      aria-label="Rows"
      class="clue-text__list"
    >
      <li
        v-for="item in rows"
        :key="item.key"
        :aria-label="item.label"
      >
        <strong>{{ item.name }}</strong>
        {{ item.status }}
      </li>
    </ol>
    <ol
      aria-label="Columns"
      class="clue-text__list"
    >
      <li
        v-for="item in columns"
        :key="item.key"
        :aria-label="item.label"
      >
        <strong>{{ item.name }}</strong>
        {{ item.status }}
      </li>
    </ol>
  </div>
  <ul
    v-else
    ref="list"
    class="clue-list"
    aria-label="Clues"
    @keydown="handleKeydown"
  >
    <li
      v-for="(label, index) in labels"
      :key="index"
      :tabindex="index === activeIndex ? 0 : -1"
      @focus="activeIndex = index"
    >
      {{ label }}
    </li>
  </ul>
</template>

<style scoped>
.clue-text {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.clue-text__list {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  font-size: 0.875rem;
  line-height: 1.35;
  list-style: none;
}

.clue-list {
  max-width: 28rem;
  margin: 0.75rem auto;
  padding: 0.5rem 1rem;
  list-style: none;
}

/* Out of sight until the keyboard or a screen reader's cursor is inside it. */
.clue-list:not(:focus-within) {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.clue-list li {
  padding: 0.25rem 0.5rem;
}
</style>
