<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from 'vue';

import { Mark } from '@game/engine';
import type { Board, Evaluation, LineEval, Marks } from '@game/engine';

import { nextFocusPiece } from '../../a11y/navigation';
import type { Cursor, FocusDirection } from '../../a11y/navigation';
import { useStrokeInput } from '../../composables/useStrokeInput';
import { useTheme } from '../../composables/useTheme';
import UiCard from '../ui/UiCard.vue';
import { NO_HIGHLIGHT } from './boardHighlight';
import type { BoardHighlight, PieceHintKind } from './boardHighlight';
import ClueCell from './ClueCell.vue';
import PieceView from './PieceView.vue';
import type { PieceAction } from './pieceAction';

interface Props {
  board: Board;
  marks: Marks;
  evaluation: Evaluation;
  /**
   * What the open hint is about: the line ids (rows first, then columns, the order of
   * `Evaluation.lines`) and the target and involved pieces.
   */
  highlight?: BoardHighlight;
  /** Ids of pieces to flag as mistakes. */
  mistakes?: number[];
  locked?: boolean;
  /** What a touch tap does; see `PieceView`. */
  touchTool?: PieceAction;
  /** What a mouse click does; see `PieceView`. */
  clickTool?: PieceAction;
  /**
   * Press and drag paints the same change onto every piece crossed (PLAN §6.4), reported as
   * `strokeStart`, `strokeOver` and `strokeEnd`. Off by default: then only `pieceAction` is emitted.
   */
  dragPaint?: boolean;
  /** Faint grid lines across the play area (a display option). */
  showGrid?: boolean;
  /** A 2 px ink border on every standing piece (a display option). */
  outlined?: boolean;
  /**
   * Show how each clue stands (PLAN §6.5). When false the clues are plain numbers the player
   * ticks by hand: toggle buttons in one roving tab stop after the pieces.
   */
  showClueProgress?: boolean;
  /** Ids of the lines the player ticked, shown only when `showClueProgress` is false. */
  lineTicks?: number[];
}

const {
  board,
  marks,
  evaluation,
  highlight = NO_HIGHLIGHT,
  mistakes = [],
  locked = false,
  touchTool = 'primary',
  clickTool = 'primary',
  dragPaint = false,
  showGrid = true,
  outlined = false,
  showClueProgress = true,
  lineTicks = [],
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
  /** The player pressed a clue to tick or untick its line. Only without clue progress. */
  lineTick: [lineId: number];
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
/** The clue the keyboard is at when clues are buttons; they form one roving tab stop. */
const clueCursor = ref(0);

const stroke = useStrokeInput({
  root,
  isEnabled: () => !locked,
  canPaint: () => dragPaint,
  touchTool: () => touchTool,
  clickTool: () => clickTool,
  onAct: (pieceId, action) => emit('pieceAction', pieceId, action),
  onStrokeStart: (pieceId, action) => emit('strokeStart', pieceId, action),
  onStrokeOver: (pieceId) => emit('strokeOver', pieceId),
  onStrokeEnd: () => emit('strokeEnd'),
});

const size = computed(() => board.puzzle.size);
const gridStyle = computed(() => ({
  '--n': String(size.value),
  gridTemplateColumns: `var(--lane) repeat(${size.value}, var(--cell))`,
  gridTemplateRows: `var(--lane) repeat(${size.value}, var(--cell))`,
}));
const targetIds = computed(() => new Set(highlight.pieces.target));
const involvedIds = computed(() => new Set(highlight.pieces.involved));
/** One band across the whole of each hinted line, drawn under the pieces. */
const bands = computed(() =>
  highlight.lines.map((lineId) => {
    const line = evaluation.lines[lineId]?.line;
    const place = (line?.index ?? 0) + 2;
    const style =
      line?.axis === 'col'
        ? { gridRow: '2 / -1', gridColumn: place }
        : { gridRow: place, gridColumn: '2 / -1' };
    return { lineId, style };
  }),
);
const focusedPieceId = computed(
  () => board.cellPiece[cursor.value.row * size.value + cursor.value.col] ?? 0,
);
const boardLabel = computed(() => `Puzzle board, ${size.value} by ${size.value}`);

function hintKind(pieceId: number): PieceHintKind | null {
  if (targetIds.value.has(pieceId)) {
    return 'target';
  }
  return involvedIds.value.has(pieceId) ? 'involved' : null;
}

/** Row clues sit in column 1, column clues in row 1; both start after the empty corner. */
function clueStyle(line: LineEval): Record<string, number> {
  const place = line.line.index + 2;
  if (line.line.axis === 'row') {
    return { gridRow: place, gridColumn: 1 };
  }
  return { gridRow: 1, gridColumn: place };
}

function focusClue(lineId: number): void {
  root.value?.querySelector<HTMLElement>(`[data-line-id="${lineId}"]`)?.focus();
}

/** Where a key takes the clue cursor, in DOM order (rows first, then columns), or `null`. */
function nextClueId(key: string, current: number, lineCount: number): number | null {
  const last = lineCount - 1;
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return Math.min(current + 1, last);
    case 'ArrowLeft':
    case 'ArrowUp':
      return Math.max(current - 1, 0);
    case 'Home':
      return 0;
    case 'End':
      return last;
    default:
      return null;
  }
}

/** The line id of the clue button a key event came from, or `null` for any other element. */
function clueIdOf(event: KeyboardEvent): number | null {
  const button =
    event.target instanceof HTMLElement ? event.target.closest('[data-line-id]') : null;
  const id = Number(button?.getAttribute('data-line-id'));
  return button === null || Number.isNaN(id) ? null : id;
}

/** Arrow keys, Home and End move between clue buttons; Space and Enter are the button's own. */
function handleClueKeydown(event: KeyboardEvent, lineId: number): void {
  const target = nextClueId(event.key, lineId, evaluation.lines.length);
  if (target === null) {
    return;
  }
  event.preventDefault();
  clueCursor.value = target;
  focusClue(target);
}

function handleClueFocus(lineId: number): void {
  clueCursor.value = lineId;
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
  const clueId = clueIdOf(event);
  if (clueId !== null && !event.ctrlKey && !event.metaKey && !event.altKey) {
    handleClueKeydown(event, clueId);
    return;
  }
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
    clueCursor.value = 0;
  },
);
</script>

<template>
  <UiCard
    as="div"
    class="board-frame"
  >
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
      <div
        class="board-play"
        aria-hidden="true"
      />
      <div
        v-for="band in bands"
        :key="band.lineId"
        class="board-band"
        :style="band.style"
        aria-hidden="true"
      />
      <div
        v-if="showGrid"
        class="board-lines"
        aria-hidden="true"
      />
      <PieceView
        v-for="piece in board.puzzle.pieces"
        :key="piece.id"
        :piece="piece"
        :state="marks[piece.id] ?? Mark.UNKNOWN"
        :hint="hintKind(piece.id)"
        :mistake="mistakes.includes(piece.id)"
        :outlined="outlined"
        :locked="locked"
        :tabbable="piece.id === focusedPieceId"
        :touchTool="touchTool"
        :clickTool="clickTool"
        @pieceAction="(id, action) => emit('pieceAction', id, action)"
        @pieceFocus="handlePieceFocus"
      />
      <!-- After the pieces in the DOM, so the clue buttons' single tab stop comes after them. -->
      <ClueCell
        v-for="(line, lineId) in evaluation.lines"
        :key="lineId"
        :line="line"
        :lineId="lineId"
        :highlighted="highlight.lines.includes(lineId)"
        :showProgress="showClueProgress"
        :ticked="lineTicks.includes(lineId)"
        :tabbable="lineId === clueCursor"
        :disabled="locked"
        :style="clueStyle(line)"
        @toggle="(id) => emit('lineTick', id)"
        @clueFocus="handleClueFocus"
      />
    </div>
  </UiCard>
</template>

<style scoped>
/* The card is 6 px padded on phones and 14 px on desktop; `--board-pad` feeds the cell maths. */
.board-frame.ui-card {
  --board-pad: 6px;

  width: fit-content;
  max-width: 100%;
  margin: 0 auto;
  padding: var(--board-pad);
}

@media (min-width: 40rem) {
  .board-frame.ui-card {
    --board-pad: 14px;
  }
}

/*
 * Cell size (PLAN §6.9): the smaller of what fits across and down, and `--cell-max` (58 px unless an ancestor sets it, as the
 * Help tutorial does for its larger board), but never under
 * 24 px (WCAG 2.2 target size, 2.5.8): a board that does not fit keeps 24 px cells and the page
 * scrolls. A clue lane is 0.9 of a cell, so there are N + 0.9 cells each way; `--lane-min` keeps
 * the lane wide enough for a compact clue box and enters the fit as (space - L) / N. The play
 * screen sets `--board-avail-h` (the height left for the board) and, on desktop, `--board-avail-w` on an ancestor; until then the
 * board leaves `--chrome-h`. The extra 4 px is the card's border.
 */
.board-view {
  --lane-min: 20px;
  --fit-w: calc(var(--board-avail-w, 100vw - 2rem) - 2 * var(--board-pad) - 4px);
  --fit-h: calc(var(--board-avail-h, 100dvh - var(--chrome-h)) - 2 * var(--board-pad) - 4px);
  --lane: max(calc(var(--cell) * 0.9), var(--lane-min));
  --cell: max(
    24px,
    min(
      var(--fit-w) / (var(--n) + 0.9),
      (var(--fit-w) - var(--lane-min)) / var(--n),
      var(--fit-h) / (var(--n) + 0.9),
      (var(--fit-h) - var(--lane-min)) / var(--n),
      var(--cell-max, 58px)
    )
  );

  position: relative;
  display: grid;
  width: max-content;
  max-width: 100%;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

.board-view.is-painting {
  touch-action: none;
}

/* The play area: paper with a 2 px ink edge. Clues sit outside it, in the lanes. */
.board-play,
.board-band,
.board-lines {
  pointer-events: none;
}

.board-play {
  grid-area: 2 / 2 / -1 / -1;
  background: var(--color-paper);
  box-shadow: 0 0 0 2px var(--color-ink);
}

/* A diagonal highlight band across a hinted line, under the pieces. */
.board-band {
  background: repeating-linear-gradient(
    135deg,
    color-mix(in srgb, var(--color-highlight) 85%, transparent) 0 6px,
    color-mix(in srgb, var(--color-highlight) 45%, transparent) 6px 12px
  );
}

.board-lines {
  grid-area: 2 / 2 / -1 / -1;
  background-image:
    linear-gradient(
      to right,
      color-mix(in srgb, var(--color-ink) 24%, transparent) 1px,
      transparent 1px
    ),
    linear-gradient(
      to bottom,
      color-mix(in srgb, var(--color-ink) 24%, transparent) 1px,
      transparent 1px
    );
  background-size: var(--cell) var(--cell);
}
</style>
