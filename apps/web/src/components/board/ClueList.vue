<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue';

import type { Evaluation } from '@game/engine';

import { useTheme } from '../../composables/useTheme';
import { clueLabel } from './boardLabels';

interface Props {
  evaluation: Evaluation;
}

const { evaluation } = defineProps<Props>();

const { strings } = useTheme();
const list = useTemplateRef<HTMLElement>('list');
/** The one list item that is a tab stop (roving tabindex). */
const activeIndex = ref(0);

const labels = computed(() => evaluation.lines.map((line) => clueLabel(line, strings.value)));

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
  <ul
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
