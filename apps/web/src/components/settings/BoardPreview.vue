<script setup lang="ts">
import { Mark, evaluate } from '@game/engine';

import { loadTutorialPuzzle } from '../../help/tutorialPuzzle';
import BoardView from '../board/BoardView.vue';

interface Props {
  showGrid: boolean;
  outlined: boolean;
  clueProgress: boolean;
}

defineProps<Props>();

/** Fixed marks: pieces 0 and 4 removed, piece 2 kept, the rest standing. */
const PREVIEW_MARKS = [
  Mark.REMOVED,
  Mark.UNKNOWN,
  Mark.KEPT,
  Mark.UNKNOWN,
  Mark.REMOVED,
  Mark.UNKNOWN,
  Mark.UNKNOWN,
  Mark.UNKNOWN,
];

const { board } = loadTutorialPuzzle();
const evaluation = evaluate(board, PREVIEW_MARKS);
</script>

<template>
  <!-- Hidden from assistive technology and inert: the switches above are the accessible part. -->
  <div
    class="board-preview"
    aria-hidden="true"
    inert
  >
    <p class="board-preview__label">Preview</p>
    <BoardView
      :board="board"
      :marks="PREVIEW_MARKS"
      :evaluation="evaluation"
      :showGrid="showGrid"
      :outlined="outlined"
      :showClueProgress="clueProgress"
      locked
    />
  </div>
</template>

<style scoped>
.board-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.5rem;
  padding: 0.75rem;
  border: 2px dashed var(--color-ink);
  border-radius: var(--radius-control);
}

.board-preview__label {
  align-self: flex-start;
  margin: 0;
  font-size: var(--text-label);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

/* A fixed cell size, so the 4×4 board always fits inside the card. */
.board-preview :deep(.board-view) {
  --cell: 46px;
}
</style>
