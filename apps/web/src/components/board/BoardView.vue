<script setup lang="ts">
import { computed } from 'vue';

import { Mark } from '@game/engine';
import type { Board, Evaluation, LineEval, Marks } from '@game/engine';

import ClueCell from './ClueCell.vue';
import PieceView from './PieceView.vue';
import type { PieceAction } from './pieceAction';

interface Highlight {
  /** Line ids: rows first, then columns (the order of `Evaluation.lines`). */
  lines: number[];
  pieces: number[];
}

interface Props {
  board: Board;
  marks: Marks;
  evaluation: Evaluation;
  highlight?: Highlight;
  /** Ids of pieces to flag as mistakes. */
  mistakes?: number[];
  locked?: boolean;
  /** What a touch tap does; see `PieceView`. */
  touchTool?: PieceAction;
}

const {
  board,
  marks,
  evaluation,
  highlight = { lines: [], pieces: [] },
  mistakes = [],
  locked = false,
  touchTool = 'primary',
} = defineProps<Props>();

const emit = defineEmits<{
  pieceAction: [pieceId: number, action: PieceAction];
  pieceFocus: [pieceId: number];
}>();

const size = computed(() => board.puzzle.size);
const gridStyle = computed(() => ({
  '--n': String(size.value),
  gridTemplateColumns: `repeat(${size.value + 1}, var(--cell))`,
  gridTemplateRows: `repeat(${size.value + 1}, var(--cell))`,
}));
const boardLabel = computed(() => `Puzzle board, ${size.value} by ${size.value}`);

/** Row clues sit in column 1, column clues in row 1; both start after the empty corner. */
function clueStyle(line: LineEval): Record<string, number> {
  const place = line.line.index + 2;
  if (line.line.axis === 'row') {
    return { gridRow: place, gridColumn: 1 };
  }
  return { gridRow: 1, gridColumn: place };
}
</script>

<template>
  <div
    class="board-view"
    role="application"
    aria-roledescription="puzzle board"
    :aria-label="boardLabel"
    :style="gridStyle"
    @contextmenu.prevent
  >
    <ClueCell
      v-for="(line, lineId) in evaluation.lines"
      :key="lineId"
      :line="line"
      :highlighted="highlight.lines.includes(lineId)"
      :style="clueStyle(line)"
    />
    <PieceView
      v-for="piece in board.puzzle.pieces"
      :key="piece.id"
      :piece="piece"
      :state="marks[piece.id] ?? Mark.UNKNOWN"
      :highlighted="highlight.pieces.includes(piece.id)"
      :mistake="mistakes.includes(piece.id)"
      :locked="locked"
      :touchTool="touchTool"
      @pieceAction="(id, action) => emit('pieceAction', id, action)"
      @pieceFocus="(id) => emit('pieceFocus', id)"
    />
  </div>
</template>

<style scoped>
.board-view {
  --cell: min((100vw - 2rem) / (var(--n) + 1), (100dvh - var(--chrome-h)) / (var(--n) + 1), 56px);

  display: grid;
  width: max-content;
  max-width: 100%;
  margin: 0 auto;
  background: var(--board-bg);
  border-radius: 0.5rem;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
</style>
