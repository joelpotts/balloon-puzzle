import type { SolverContext, Step, Technique } from '../types.js';
import { analyseWindow } from '../window.js';

/**
 * T2b: single-line subset sum. A piece that is in no subset of the line's unknown pieces
 * covering exactly `need` cells is removed; a piece that is in every such subset is kept.
 * Implemented as a one-line window, whose groups are the pieces of equal weight. See PLAN.md §4.
 */
export const lineFit: Technique = {
  id: 'line-fit',
  level: 2,
  find: findLineFit,
};

function findLineFit(ctx: SolverContext): Step | null {
  for (const [lineId, unknownIds] of ctx.unknown.entries()) {
    if (unknownIds.length === 0) {
      continue;
    }
    const window = analyseWindow(ctx, [lineId]);
    if (window && window.decisions.length > 0) {
      return {
        technique: 'line-fit',
        level: 2,
        lines: [lineId],
        decisions: window.decisions,
        detail: window.detail,
      };
    }
  }
  return null;
}
