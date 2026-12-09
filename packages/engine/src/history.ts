import type { Marks } from './types.js';
import { Mark } from './types.js';

/** One piece changing from one mark to another (PLAN.md §3.2). */
export interface Move {
  /** Index of the piece in `Marks`. */
  piece: number;
  /** The mark the piece must have before the move. */
  from: Mark;
  /** The mark the piece has after the move. */
  to: Mark;
}

/**
 * One user action (a click, a reset, a drag-paint stroke). Undone and redone as one step.
 * Moves apply in order, so a batch may touch the same piece more than once.
 */
export type MoveBatch = Move[];

/** Undo and redo stacks. Plain data, so it survives a JSON round trip. */
export interface History {
  /** Applied batches, oldest first. */
  past: MoveBatch[];
  /** Undone batches, in the forward order they were applied; the next redo is the last one. */
  future: MoveBatch[];
}

/** Returns a history with nothing to undo or redo. */
export function emptyHistory(): History {
  return { past: [], future: [] };
}

/**
 * Applies one move and returns a new array. Same as `applyBatch(marks, [move])`.
 *
 * @throws Error if the piece's current mark is not `move.from`.
 */
export function applyMove(marks: Marks, move: Move): Marks {
  return applyBatch(marks, [move]);
}

/**
 * Applies a batch and returns a new array; `marks` is not changed.
 *
 * @throws Error if a move's `from` does not match the mark it finds at that point.
 */
export function applyBatch(marks: Marks, batch: MoveBatch): Marks {
  return applyMoves(marks, batch, 'applyBatch');
}

/**
 * Records a batch as the latest action and clears the redo stack.
 * An empty batch changes nothing (no point in an undo step that does nothing).
 */
export function pushBatch(history: History, batch: MoveBatch): History {
  if (batch.length === 0) {
    return { past: [...history.past], future: [...history.future] };
  }
  return { past: [...history.past, batch], future: [] };
}

/**
 * Undoes the latest batch. Returns `null` when there is nothing to undo.
 *
 * @throws Error if the marks no longer match the batch that would be undone.
 */
export function undo(marks: Marks, history: History): { marks: Marks; history: History } | null {
  const batch = history.past.at(-1);
  if (batch === undefined) {
    return null;
  }
  return {
    marks: applyMoves(marks, invertBatch(batch), 'undo'),
    history: { past: history.past.slice(0, -1), future: [...history.future, batch] },
  };
}

/**
 * Reapplies the most recently undone batch. Returns `null` when there is nothing to redo.
 *
 * @throws Error if the marks do not match the batch that would be redone.
 */
export function redo(marks: Marks, history: History): { marks: Marks; history: History } | null {
  const batch = history.future.at(-1);
  if (batch === undefined) {
    return null;
  }
  return {
    marks: applyMoves(marks, batch, 'redo'),
    history: { past: [...history.past, batch], future: history.future.slice(0, -1) },
  };
}

/**
 * The batch that sets every piece that is not UNKNOWN back to UNKNOWN. Undoing it restores
 * the old marks in one step (PLAN.md §6.3). Empty when the marks are already all UNKNOWN.
 */
export function resetBatch(marks: Marks): MoveBatch {
  const batch: MoveBatch = [];
  for (const [piece, mark] of marks.entries()) {
    if (mark !== Mark.UNKNOWN) {
      batch.push({ piece, from: mark, to: Mark.UNKNOWN });
    }
  }
  return batch;
}

/**
 * Applies moves in order to a copy of `marks`. `caller` names the public function in the
 * error message, so a stale move is reported where the user-facing call was made.
 */
function applyMoves(marks: Marks, moves: MoveBatch, caller: string): Marks {
  const next = [...marks];
  for (const move of moves) {
    const current = next[move.piece];
    if (current !== move.from) {
      throw new Error(
        `${caller}: piece ${move.piece} has mark ${String(current)}, expected ${move.from}`,
      );
    }
    next[move.piece] = move.to;
  }
  return next;
}

/**
 * The batch that undoes `batch`: each move swapped (`from` and `to`), in reverse order,
 * so later moves on the same piece are undone first.
 */
function invertBatch(batch: MoveBatch): MoveBatch {
  return batch.map((move) => ({ piece: move.piece, from: move.to, to: move.from })).reverse();
}
