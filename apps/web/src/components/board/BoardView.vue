<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from 'vue';

import { Mark } from '@game/engine';
import type { Board, Evaluation, LineEval, Marks } from '@game/engine';

import { nextFocusPiece } from '../../a11y/navigation';
import type { Cursor, FocusDirection } from '../../a11y/navigation';
import { useStrokeInput } from '../../composables/useStrokeInput';
import { useTheme } from '../../composables/useTheme';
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
  /**
   * Press and drag paints the same change onto every piece crossed (PLAN §6.4), reported as
   * `strokeStart`, `strokeOver` and `strokeEnd`. Off by default: then only `pieceAction` is emitted.
   */
  dragPaint?: boolean;
}

const {
  board,
  marks,
  evaluation,
  highlight = { lines: [], pieces: [] },
  mistakes = [],
  locked = false,
  touchTool = 'primary',
  dragPaint = false,
} = defineProps<Props>();

const emit = defineEmits<{
  pieceAction: [pieceId: number, action: PieceAction];
  /** Backspace or Delete: set the piece back to undecided. */
  pieceClear: [pieceId: number];
  pieceFocus: [pieceId: number];
  /** A stroke began on a piece with this action. Only with `dragPaint`. */
  strokeStart: [pieceId: number, action: PieceAction];
  /** The stroke reached another piece. */
  strokeOver: [pieceId: number];
  /** The pointer was released; the stroke is complete. */
  strokeEnd: [];
}>();

/** Navigation keys and where they take the cursor (PLAN §6.4). */
const NAVIGATION_KEYS: Record<string, FocusDirection> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  Home: 'rowStart',
  End: 'rowEnd',
  PageUp: 'colStart',
  PageDown: 'colEnd',
};

const { strings } = useTheme();
const instructionsId = useId();
const root = useTemplateRef<HTMLElement>('root');
/** The cell the keyboard is at; focus sits on the piece covering it (roving tabindex). */
const cursor = ref<Cursor>({ row: 0, col: 0 });

const stroke = useStrokeInput({
  root,
  isEnabled: () => !locked,
  canPaint: () => dragPaint,
  touchTool: () => touchTool,
  onAct: (pieceId, action) => emit('pieceAction', pieceId, action),
  onStrokeStart: (pieceId, action) => emit('strokeStart', pieceId, action),
  onStrokeOver: (pieceId) => emit('strokeOver', pieceId),
  onStrokeEnd: () => emit('strokeEnd'),
});

const size = computed(() => board.puzzle.size);
const gridStyle = computed(() => ({
  '--n': String(size.value),
  gridTemplateColumns: `repeat(${size.value + 1}, var(--cell))`,
  gridTemplateRows: `repeat(${size.value + 1}, var(--cell))`,
}));
const focusedPieceId = computed(
  () => board.cellPiece[cursor.value.row * size.value + cursor.value.col] ?? 0,
);
const boardLabel = computed(() => `Puzzle board, ${size.value} by ${size.value}`);

/** Row clues sit in column 1, column clues in row 1; both start after the empty corner. */
function clueStyle(line: LineEval): Record<string, number> {
  const place = line.line.index + 2;
  if (line.line.axis === 'row') {
    return { gridRow: place, gridColumn: 1 };
  }
  return { gridRow: 1, gridColumn: place };
}

function focusPiece(pieceId: number): void {
  root.value?.querySelector<HTMLElement>(`[data-piece-id="${pieceId}"]`)?.focus();
}

function moveCursor(direction: FocusDirection): void {
  const target = nextFocusPiece(board, cursor.value, direction);
  if (target !== null) {
    cursor.value = target.cursor;
    focusPiece(target.pieceId);
  }
}

/** Space and Enter act as "primary", K and "." as "secondary", Backspace and Delete as clear. */
function actOnFocusedPiece(key: string): boolean {
  const pieceId = focusedPieceId.value;
  const isPrimary = key === ' ' || key === 'Enter';
  const isSecondary = key === 'k' || key === 'K' || key === '.';
  const isClear = key === 'Backspace' || key === 'Delete';
  if (!isPrimary && !isSecondary && !isClear) {
    return false;
  }
  if (locked) {
    return true;
  }
  if (isClear) {
    emit('pieceClear', pieceId);
  } else {
    emit('pieceAction', pieceId, isPrimary ? 'primary' : 'secondary');
  }
  return true;
}

/** The id of the piece button a key event came from, or `null` for any other element. */
function pieceIdOf(event: KeyboardEvent): number | null {
  const button =
    event.target instanceof HTMLElement ? event.target.closest('[data-piece-id]') : null;
  const id = Number(button?.getAttribute('data-piece-id'));
  return button === null || Number.isNaN(id) ? null : id;
}

function handleKeydown(event: KeyboardEvent): void {
  const pieceId = pieceIdOf(event);
  if (pieceId === null || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  syncCursor(pieceId);
  const direction = NAVIGATION_KEYS[event.key];
  if (direction !== undefined) {
    event.preventDefault();
    moveCursor(direction);
  } else if (actOnFocusedPiece(event.key)) {
    // Stops the browser's own Space/Enter click, which would act a second time.
    event.preventDefault();
  }
}

/** Firefox clicks a button on Space key-up unless that is prevented too. */
function handleKeyup(event: KeyboardEvent): void {
  if (pieceIdOf(event) !== null && event.key === ' ') {
    event.preventDefault();
  }
}

/** Puts the cursor on a piece (its top-left cell) unless it is already inside it. */
function syncCursor(pieceId: number): void {
  const piece = board.puzzle.pieces[pieceId];
  if (piece !== undefined && pieceId !== focusedPieceId.value) {
    cursor.value = { row: piece.row, col: piece.col };
  }
}

/** A click or a screen reader moved focus to a piece: the cursor goes to it. */
function handlePieceFocus(pieceId: number): void {
  syncCursor(pieceId);
  emit('pieceFocus', pieceId);
}

watch(
  () => board,
  () => {
    cursor.value = { row: 0, col: 0 };
  },
);
</script>

<template>
  <div
    ref="root"
    class="board-view"
    :class="{ 'is-painting': stroke.isPainting.value }"
    role="application"
    aria-roledescription="puzzle board"
    :aria-label="boardLabel"
    :aria-describedby="instructionsId"
    :style="gridStyle"
    @contextmenu.capture="stroke.handleClickCapture"
    @contextmenu.prevent
    @click.capture="stroke.handleClickCapture"
    @pointerdown="stroke.handlePointerDown"
    @pointermove="stroke.handlePointerMove"
    @pointerup="stroke.handlePointerEnd"
    @pointercancel="stroke.handlePointerEnd"
    @touchmove="stroke.handleTouchMove"
    @keydown="handleKeydown"
    @keyup="handleKeyup"
  >
    <p
      :id="instructionsId"
      class="visually-hidden"
    >
      {{ strings.boardInstructions }}
    </p>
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
      :tabbable="piece.id === focusedPieceId"
      :touchTool="touchTool"
      @pieceAction="(id, action) => emit('pieceAction', id, action)"
      @pieceFocus="handlePieceFocus"
    />
  </div>
</template>

<style scoped>
.board-view {
  --cell: min((100vw - 2rem) / (var(--n) + 1), (100dvh - var(--chrome-h)) / (var(--n) + 1), 56px);

  position: relative;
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

.board-view.is-painting {
  touch-action: none;
}
</style>
