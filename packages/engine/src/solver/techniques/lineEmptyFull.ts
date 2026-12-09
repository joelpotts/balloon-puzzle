import { Mark } from '../../types.js';
import type { SolverContext, Step, Technique } from '../types.js';

/**
 * T1: a line that has no decided piece yet and a target of 0 loses all its pieces; a target
 * of N (every cell of the line) keeps them all. See PLAN.md §4.
 */
export const lineEmptyFull: Technique = {
  id: 'line-empty-full',
  level: 1,
  find: findLineEmptyFull,
};

function findLineEmptyFull(ctx: SolverContext): Step | null {
  for (const [lineId, pieceIds] of ctx.board.linePieces.entries()) {
    const isUntouched = ctx.unknown[lineId]!.length === pieceIds.length;
    if (!isUntouched) {
      continue;
    }
    const target = ctx.target[lineId]!;
    const value = valueForUntouchedLine(target, ctx.board.puzzle.size);
    if (value !== null) {
      return buildStep(lineId, pieceIds, value, target);
    }
  }
  return null;
}

function valueForUntouchedLine(target: number, lineCells: number): Mark | null {
  if (target === 0) {
    return Mark.REMOVED;
  }
  return target === lineCells ? Mark.KEPT : null;
}

function buildStep(lineId: number, pieceIds: number[], value: Mark, target: number): Step {
  return {
    technique: 'line-empty-full',
    level: 1,
    lines: [lineId],
    decisions: pieceIds.map((piece) => ({ piece, value })),
    detail: { target, count: pieceIds.length },
  };
}
