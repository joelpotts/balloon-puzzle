import { Mark } from '../../types.js';
import type { SolverContext, Step, Technique } from '../types.js';

/**
 * T2: a line that needs no more cells loses all its unknown pieces; a line that needs every
 * cell its unknown pieces cover keeps them all; and an unknown piece that covers more of the
 * line than the line still needs is removed. See PLAN.md §4.
 */
export const lineSaturation: Technique = {
  id: 'line-saturation',
  level: 1,
  find: findLineSaturation,
};

function findLineSaturation(ctx: SolverContext): Step | null {
  for (const [lineId, weights] of ctx.unknownWeights.entries()) {
    if (weights.length === 0) {
      continue;
    }
    const need = ctx.need[lineId]!;
    if (need === 0) {
      return buildStep(ctx, lineId, () => Mark.REMOVED);
    }
    if (need === sum(weights)) {
      return buildStep(ctx, lineId, () => Mark.KEPT);
    }
    if (weights.some((weight) => weight > need)) {
      return buildStep(ctx, lineId, (weight) => (weight > need ? Mark.REMOVED : null));
    }
  }
  return null;
}

/** Decides the line's unknown pieces with `decide`, which returns null to leave a piece open. */
function buildStep(
  ctx: SolverContext,
  lineId: number,
  decide: (weight: number) => Mark | null,
): Step {
  const weights = ctx.unknownWeights[lineId]!;
  const decisions: Step['decisions'] = [];
  for (const [index, piece] of ctx.unknown[lineId]!.entries()) {
    const value = decide(weights[index]!);
    if (value !== null) {
      decisions.push({ piece, value });
    }
  }
  const target = ctx.target[lineId]!;
  const need = ctx.need[lineId]!;
  return {
    technique: 'line-saturation',
    level: 1,
    lines: [lineId],
    decisions,
    // `weights` are the cells of each unknown piece, in ascending piece id (the hint names
    // the piece that is too big for `need`).
    detail: { target, kept: target - need, need, cap: sum(weights), weights: [...weights] },
  };
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
