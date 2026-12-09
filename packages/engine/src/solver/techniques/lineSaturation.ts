import { Mark } from '../../types.js';
import type { SolverContext, Step, Technique } from '../types.js';

/**
 * T2: a line that needs nothing more loses all its unknown pieces; a line that needs as many
 * as it has unknown pieces keeps them all. See PLAN.md §4.
 */
export const lineSaturation: Technique = {
  id: 'line-saturation',
  level: 1,
  find: findLineSaturation,
};

function findLineSaturation(ctx: SolverContext): Step | null {
  for (const [lineId, unknownIds] of ctx.unknown.entries()) {
    if (unknownIds.length === 0) {
      continue;
    }
    const need = ctx.need[lineId]!;
    if (need === 0) {
      return buildStep(ctx, lineId, Mark.REMOVED);
    }
    if (need === unknownIds.length) {
      return buildStep(ctx, lineId, Mark.KEPT);
    }
  }
  return null;
}

function buildStep(ctx: SolverContext, lineId: number, value: Mark): Step {
  const unknownIds = ctx.unknown[lineId]!;
  const target = ctx.target[lineId]!;
  return {
    technique: 'line-saturation',
    level: 1,
    lines: [lineId],
    decisions: unknownIds.map((piece) => ({ piece, value })),
    detail: { target, kept: target - ctx.need[lineId]!, unknown: unknownIds.length },
  };
}
