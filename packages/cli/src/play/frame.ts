import { evaluate, toAscii } from '@game/engine';
import type { LineEval } from '@game/engine';

import type { PlayState } from './state.js';

const ROW_PREFIX_WIDTH = 4;
const CELL_WIDTH = 3;
/** Each column takes 4 characters: the wall, a 3-character cell. */
const COLUMN_SLOT_WIDTH = 4;
const SECONDS_PER_MINUTE = 60;
const MS_PER_SECOND = 1000;
const INVERSE = '\u001b[7m';
const RESET = '\u001b[0m';
const REMOVED_GLYPH = '·';
const KEPT_GLYPH = '●';
const EXACT_BADGE = '✓';
const UNDER_BADGE = '!';
const KEY_HELP = 'arrows move  space pop  k mark  u undo  r redo  h hint  c check  q quit';

/** How a frame is drawn. */
export interface FrameOptions {
  elapsedMs: number;
  /** False for `NO_COLOR`: the cursor is drawn as `[x]` instead of inverse video. */
  useColor: boolean;
}

/** `m:ss`, the way the clock and the win message show a time. */
export function formatElapsed(elapsedMs: number): string {
  const totalSeconds = Math.floor(elapsedMs / MS_PER_SECOND);
  const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  return `${String(minutes)}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Draws the whole screen for a state, without any clear-screen escape: clue targets with their
 * status, the board (`·` popped, `●` kept, the cursor cell highlighted), then the footer
 * with the key help, the clock and the hint text. Lines are joined with `\n`.
 */
export function renderFrame(state: PlayState, options: FrameOptions): string {
  const { board } = state;
  const { size } = board.puzzle;
  const lineEvals = evaluate(board, state.marks).lines;
  const rowEvals = lineEvals.slice(0, size);
  const colEvals = lineEvals.slice(size);
  const hinted = new Set(state.hintLines);

  const drawn = toAscii(board, { marks: state.marks, targets: false })
    .replaceAll('.', REMOVED_GLYPH)
    .replaceAll('o', KEPT_GLYPH)
    .split('\n');
  const boardLines = drawn.map((line, index) => {
    const isCellRow = index % 2 === 1;
    if (!isCellRow) {
      return line;
    }
    const row = (index - 1) / 2;
    const withCursor =
      row === state.cursor.row ? markCursor(line, state.cursor.col, options) : line;
    return (
      rowPrefix(rowEvals[row], hinted.has(row)) +
      withCursor.slice(ROW_PREFIX_WIDTH) +
      rowBadge(rowEvals[row])
    );
  });

  const hintedCols = colEvals.map((_, col) => hinted.has(size + col));
  return [
    ...columnMarkerLines(hintedCols),
    columnSlots(colEvals.map((lineEval) => String(lineEval.target))),
    ...boardLines,
    columnSlots(colEvals.map(badgeOf)),
    '',
    KEY_HELP,
    `Time ${formatElapsed(options.elapsedMs)}`,
    ...(state.message === '' ? [] : [state.message]),
  ].join('\n');
}

/** The 3 characters of the cursor cell, as inverse video or, without colour, as `[x]`. */
function markCursor(line: string, col: number, options: FrameOptions): string {
  const start = ROW_PREFIX_WIDTH + 1 + COLUMN_SLOT_WIDTH * col;
  const cell = line.slice(start, start + CELL_WIDTH);
  const shown = options.useColor ? `${INVERSE}${cell}${RESET}` : `[${cell.charAt(1)}]`;
  return line.slice(0, start) + shown + line.slice(start + CELL_WIDTH);
}

/** Target right-aligned to 2 characters, 2 spaces; a hinted row gets `>` in the last one. */
function rowPrefix(lineEval: LineEval | undefined, isHinted: boolean): string {
  const target = String(lineEval?.target ?? 0).padStart(2);
  return `${target} ${isHinted ? '>' : ' '}`;
}

function rowBadge(lineEval: LineEval | undefined): string {
  return lineEval === undefined ? '' : `  ${badgeOf(lineEval)}`;
}

/** Status next to a clue: `-2` (cells too many), a tick when exact, `!` when too few are standing. */
function badgeOf(lineEval: LineEval): string {
  switch (lineEval.status) {
    case 'exact':
      return EXACT_BADGE;
    case 'over':
      return `-${String(lineEval.standing - lineEval.target)}`;
    case 'under':
      return UNDER_BADGE;
  }
}

/** One text per column, right-aligned over the cell centre (the layout `toAscii` uses for targets). */
function columnSlots(texts: readonly string[]): string {
  const slots = texts.map((text) => ` ${text.padStart(2)} `);
  return ' '.repeat(ROW_PREFIX_WIDTH) + slots.join('').trimEnd();
}

/** A line of `v` above the hinted columns; no line at all when no column is hinted. */
function columnMarkerLines(hintedCols: readonly boolean[]): string[] {
  if (!hintedCols.includes(true)) {
    return [];
  }
  const slots = hintedCols.map((isHinted) => (isHinted ? '  v ' : '    '));
  return [' '.repeat(ROW_PREFIX_WIDTH) + slots.join('').trimEnd()];
}
