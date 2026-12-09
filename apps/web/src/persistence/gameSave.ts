import { Mark } from '@game/engine';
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
    isCount(save.savedAt)
  );
}
