import { applyBatch } from '@game/engine';
import type { Mark, Marks, MoveBatch } from '@game/engine';

/**
 * A drag-paint stroke in progress (PLAN §6.4): the change `from → to` is applied to every piece
 * the pointer crosses that is currently `from`. Plain data, so it can be tested without a browser.
 */
export interface Stroke {
  /** The mark a piece must have to be painted: the first piece's mark when the stroke began. */
  from: Mark;
  /** The mark painted onto those pieces. */
  to: Mark;
  /** Every piece the stroke has touched, painted or skipped, in order; none is handled twice. */
  visited: number[];
  /** The moves made so far: the one undo step the stroke becomes. */
  moves: MoveBatch;
}

/** An empty stroke that will paint `from → to`. */
export function startStroke(from: Mark, to: Mark): Stroke {
  return { from, to, visited: [], moves: [] };
}

/**
 * The stroke and marks after the pointer reaches `pieceId`. A piece is painted only the first time
 * the stroke reaches it, and only if its mark is the stroke's `from`; any other piece is skipped.
 * Returns the same objects when nothing changes.
 */
export function strokeStep(
  marks: Marks,
  stroke: Stroke,
  pieceId: number,
): { marks: Marks; stroke: Stroke } {
  const current = marks[pieceId];
  if (current === undefined || stroke.visited.includes(pieceId)) {
    return { marks, stroke };
  }
  const visited = [...stroke.visited, pieceId];
  if (current !== stroke.from) {
    return { marks, stroke: { ...stroke, visited } };
  }
  const move = { piece: pieceId, from: stroke.from, to: stroke.to };
  return {
    marks: applyBatch(marks, [move]),
    stroke: { ...stroke, visited, moves: [...stroke.moves, move] },
  };
}
