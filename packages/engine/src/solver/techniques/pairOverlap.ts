import { buildShareGraph, isSubsetOf } from '../shareGraph.js';
import type { SolverContext, Step, Technique } from '../types.js';
import { analyseWindow } from '../window.js';

/**
 * T4: the general two-line window for lines that share unknown pieces without one containing
 * the other. One step decides every part (A only, shared, B only) the window pins down.
 * See PLAN.md §4 and §3.6.
 */
export const pairOverlap: Technique = {
  id: 'pair-overlap',
  level: 3,
  find: findPairOverlap,
};

function findPairOverlap(ctx: SolverContext): Step | null {
  const shares = buildShareGraph(ctx);
  for (let a = 0; a < shares.length; a++) {
    for (let b = a + 1; b < shares.length; b++) {
      if (!shares[a]![b] || isSubsetPair(ctx, a, b)) {
        continue;
      }
      const step = buildStep(ctx, a, b);
      if (step) {
        return step;
      }
    }
  }
  return null;
}

function isSubsetPair(ctx: SolverContext, a: number, b: number): boolean {
  const unknownA = ctx.unknown[a]!;
  const unknownB = ctx.unknown[b]!;
  return isSubsetOf(unknownA, unknownB) || isSubsetOf(unknownB, unknownA);
}

function buildStep(ctx: SolverContext, a: number, b: number): Step | null {
  const window = analyseWindow(ctx, [a, b]);
  if (!window || window.decisions.length === 0) {
    return null;
  }
  return {
    technique: 'pair-overlap',
    level: 3,
    lines: [a, b],
    decisions: window.decisions,
    detail: { ...window.detail, ...sharedBounds(ctx, a, b) },
  };
}

/**
 * The closed form of PLAN.md §4 for explaining the step: with S = U(A) ∩ U(B), the shared part
 * holds between `kMin = max(0, need(A) − |A\S|, need(B) − |B\S|)` and
 * `kMax = min(|S|, need(A), need(B))` kept pieces.
 */
function sharedBounds(
  ctx: SolverContext,
  a: number,
  b: number,
): { shared: number[]; kMin: number; kMax: number } {
  const unknownA = ctx.unknown[a]!;
  const unknownB = ctx.unknown[b]!;
  const inB = new Set(unknownB);
  const shared = unknownA.filter((piece) => inB.has(piece));
  const needA = ctx.need[a]!;
  const needB = ctx.need[b]!;
  const onlyA = unknownA.length - shared.length;
  const onlyB = unknownB.length - shared.length;
  return {
    shared,
    kMin: Math.max(0, needA - onlyA, needB - onlyB),
    kMax: Math.min(shared.length, needA, needB),
  };
}
