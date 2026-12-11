import { Mark, redo, undo } from '@game/engine';
import type { History, Marks, Move, MoveBatch } from '@game/engine';

/** What `bp:v1:game:<puzzleKey>` holds (PLAN §6.7). */
export interface GameSave {
  /** One digit per piece: 0 unknown, 1 removed, 2 kept. */
  marks: string;
  history: History;
  elapsedMs: number;
  hintsUsed: number;
  checksUsed: number;
  completedAt?: number;
  savedAt: number;
  /**
   * A daily's share code (PLAN §6.7), so the day's puzzle stays the same if the generator changes.
   * Saves from before BP-40 and free-play saves (whose key is the code) have none.
   */
  code?: string;
  /**
   * Lines the player ticked by hand while clue progress is off (PLAN §6.7): sorted line ids,
   * rows first then columns. Saves from before the setting have none.
   */
  lineTicks?: number[];
}

const DIGIT_BY_MARK: Record<Mark, string> = {
  [Mark.UNKNOWN]: '0',
  [Mark.REMOVED]: '1',
  [Mark.KEPT]: '2',
};

/** Marks as a digit string, one digit per piece. */
export function encodeMarks(marks: Marks): string {
  return marks.map((mark) => DIGIT_BY_MARK[mark]).join('');
}

/** Marks from a digit string, or `null` if the length is not `pieceCount` or a digit is not 0/1/2. */
export function decodeMarks(digits: string, pieceCount: number): Marks | null {
  if (digits.length !== pieceCount || !/^[012]*$/.test(digits)) {
    return null;
  }
  const markByDigit = [Mark.UNKNOWN, Mark.REMOVED, Mark.KEPT];
  return [...digits].map((digit) => markByDigit[Number(digit)] ?? Mark.UNKNOWN);
}

function isMark(value: unknown): value is Mark {
  return value === Mark.UNKNOWN || value === Mark.REMOVED || value === Mark.KEPT;
}

function isMove(value: unknown, pieceCount: number): value is Move {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const move = value as Record<string, unknown>;
  return (
    typeof move.piece === 'number' &&
    Number.isInteger(move.piece) &&
    move.piece >= 0 &&
    move.piece < pieceCount &&
    isMark(move.from) &&
    isMark(move.to)
  );
}

function isBatchList(value: unknown, pieceCount: number): value is MoveBatch[] {
  return (
    Array.isArray(value) &&
    value.every(
      (batch: unknown) => Array.isArray(batch) && batch.every((move) => isMove(move, pieceCount)),
    )
  );
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/** Checks the shape of a stored game for a board with `pieceCount` pieces. */
export function isGameSave(value: unknown, pieceCount: number): value is GameSave {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const save = value as Record<string, unknown>;
  const history = save.history as Record<string, unknown> | null | undefined;
  return (
    typeof save.marks === 'string' &&
    decodeMarks(save.marks, pieceCount) !== null &&
    typeof history === 'object' &&
    history !== null &&
    isBatchList(history.past, pieceCount) &&
    isBatchList(history.future, pieceCount) &&
    isCount(save.elapsedMs) &&
    isCount(save.hintsUsed) &&
    isCount(save.checksUsed) &&
    (save.completedAt === undefined || isCount(save.completedAt)) &&
    isCount(save.savedAt) &&
    (save.code === undefined || typeof save.code === 'string')
  );
}

/**
 * The ticked line ids of a stored save, sorted and without repeats. Anything that is not a list
 * of line ids for a board with `lineCount` lines gives no ticks: ticks are a convenience, so a
 * bad value never costs the player the rest of the save.
 */
export function decodeLineTicks(value: unknown, lineCount: number): number[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const isLineId = (item: unknown): item is number =>
    typeof item === 'number' && Number.isInteger(item) && item >= 0 && item < lineCount;
  if (!value.every(isLineId)) {
    return [];
  }
  return [...new Set(value)].sort((a, b) => a - b);
}

type HistoryStep = (marks: Marks, history: History) => { marks: Marks; history: History } | null;

/** Whether `step` (undo or redo) can be applied until the history runs out, without throwing. */
function canReplay(marks: Marks, history: History, step: HistoryStep): boolean {
  let state: { marks: Marks; history: History } | null = { marks, history };
  try {
    while (state !== null) {
      state = step(state.marks, state.history);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Whether a saved history still matches its saved marks: every past batch can be undone and
 * every future batch redone. A save can have the right shape and still fail this (for example
 * a hand-edited or half-written save), and the engine's `undo`/`redo` throw on a mismatch.
 */
export function isHistoryConsistent(marks: Marks, history: History): boolean {
  return canReplay(marks, history, undo) && canReplay(marks, history, redo);
}
