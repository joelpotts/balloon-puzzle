import { areParallel, buildShareGraph, isSubsetOf } from '../shareGraph.js';
import type { SolverContext, Step, Technique } from '../types.js';
import { analyseWindow } from '../window.js';

/**
 * T4: the general two-line window, in cells, for lines that share unknown pieces without one
 * containing the other. One step decides every part (A only, shared, B only) the window pins down.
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
    // The closed-form bounds only make sense when a shared piece weighs the same in both lines.
    detail: areParallel(ctx, a, b)
      ? { ...window.detail, ...sharedBounds(ctx, a, b) }
      : { ...window.detail },
  };
}

/**
 * The closed form of PLAN.md §4 for explaining the step, in cells: with S = U(A) ∩ U(B), the
 * shared pieces cover between `kMin = max(0, need(A) − cap(A\S), need(B) − cap(B\S))` and
 * `kMax = min(cap(S), need(A), need(B))` cells. Only for parallel lines: there a shared piece has
 * the same weight in both (PLAN.md §2 fact 2), so `cap(S)` is measured in line A. A row and a
 * column weigh their shared piece differently, so their steps carry no bounds.
 */
function sharedBounds(
  ctx: SolverContext,
  a: number,
  b: number,
): { shared: number[]; kMin: number; kMax: number } {
  const inB = new Set(ctx.unknown[b]);
  const shared = ctx.unknown[a]!.filter((piece) => inB.has(piece));
  const sharedCellsA = cellsOf(ctx, a, (piece) => inB.has(piece));
  const onlyA = cellsOf(ctx, a, (piece) => !inB.has(piece));
  const sharedSet = new Set(shared);
  const onlyB = cellsOf(ctx, b, (piece) => !sharedSet.has(piece));
  const needA = ctx.need[a]!;
  const needB = ctx.need[b]!;
  return {
    shared,
    kMin: Math.max(0, needA - onlyA, needB - onlyB),
    kMax: Math.min(sharedCellsA, needA, needB),
  };
}

/** The cells that a line's unknown pieces matching `isIncluded` cover in that line. */
function cellsOf(
  ctx: SolverContext,
  lineId: number,
  isIncluded: (piece: number) => boolean,
): number {
  const weights = ctx.unknownWeights[lineId]!;
  return ctx.unknown[lineId]!.reduce(
    (cells, piece, index) => (isIncluded(piece) ? cells + weights[index]! : cells),
    0,
  );
}
