import { buildShareGraph, isSubsetOf } from '../shareGraph.js';
import type { SolverContext, Step, Technique } from '../types.js';
import { analyseWindow } from '../window.js';

/**
 * T3: two lines A, B where every unknown piece of A is also in B. The pieces only B has must
 * hold exactly `need(B) − need(A)` kept ones, which decides them when that is 0 or all of
 * them. Implemented as a two-line window. See PLAN.md §4.
 */
export const pairSubset: Technique = {
  id: 'pair-subset',
  level: 2,
  find: findPairSubset,
};

function findPairSubset(ctx: SolverContext): Step | null {
  const shares = buildShareGraph(ctx);
  for (let a = 0; a < shares.length; a++) {
    for (let b = a + 1; b < shares.length; b++) {
      if (!shares[a]![b]) {
        continue;
      }
      const subsetPair = orderAsSubset(ctx, a, b);
      const step = subsetPair && buildStep(ctx, subsetPair);
      if (step) {
        return step;
      }
    }
  }
  return null;
}

/** `[A, B]` with U(A) ⊆ U(B), or null when neither unknown set contains the other. */
function orderAsSubset(ctx: SolverContext, a: number, b: number): [number, number] | null {
  if (isSubsetOf(ctx.unknown[a]!, ctx.unknown[b]!)) {
    return [a, b];
  }
  return isSubsetOf(ctx.unknown[b]!, ctx.unknown[a]!) ? [b, a] : null;
}

function buildStep(ctx: SolverContext, [subsetLine, supersetLine]: [number, number]): Step | null {
  const lines = [subsetLine, supersetLine].sort((x, y) => x - y);
  const window = analyseWindow(ctx, lines);
  if (!window || window.decisions.length === 0) {
    return null;
  }
  const subsetPieces = new Set(ctx.unknown[subsetLine]);
  return {
    technique: 'pair-subset',
    level: 2,
    lines,
    decisions: window.decisions,
    detail: {
      ...window.detail,
      subsetLine,
      supersetLine,
      difference: ctx.unknown[supersetLine]!.filter((piece) => !subsetPieces.has(piece)),
    },
  };
}
