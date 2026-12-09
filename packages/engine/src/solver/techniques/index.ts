import type { SolverContext, Step, TechniqueId, Technique, TechniqueEntry } from '../types.js';
import { bandSum } from './bandSum.js';
import { PROPAGATION_MAX_LEVEL, findContradiction } from './contradiction.js';
import { lineEmptyFull } from './lineEmptyFull.js';
import { lineFit } from './lineFit.js';
import { lineSaturation } from './lineSaturation.js';
import { pairOverlap } from './pairOverlap.js';
import { pairSubset } from './pairSubset.js';
import { tripleWindow } from './tripleWindow.js';

/**
 * T7, level 5 (PLAN.md §4). Defined here rather than in `contradiction.ts` because it
 * propagates with this registry's level ≤ 3 techniques; importing the registry from there
 * would create an import cycle.
 */
const contradiction: Technique = {
  id: 'contradiction',
  level: 5,
  find: (ctx: SolverContext): Step | null =>
    findContradiction(ctx, selectTechniques({ maxLevel: PROPAGATION_MAX_LEVEL })),
};

/**
 * Every technique in the order the solver tries it, cheapest level first. The order is part
 * of the generator's output: changing it bumps `GENERATOR_VERSION`. New techniques go at the
 * end of their level (PLAN.md §4); `line-fit` sits before `pair-subset` because PLAN.md §4
 * fixes that order (it was added with the cell-counting rule, before anything was published).
 */
export const TECHNIQUE_REGISTRY: readonly TechniqueEntry[] = [
  { technique: lineEmptyFull, defaultEnabled: true },
  { technique: lineSaturation, defaultEnabled: true },
  { technique: lineFit, defaultEnabled: true },
  { technique: pairSubset, defaultEnabled: true },
  { technique: pairOverlap, defaultEnabled: true },
  { technique: tripleWindow, defaultEnabled: true },
  // OPEN-QUESTION Q16: band-sum stays opt-in until playtests show players use it.
  { technique: bandSum, defaultEnabled: false },
  // OPEN-QUESTION Q4: contradiction is opt-in; the grader enables it for Expert only (BP-13).
  { technique: contradiction, defaultEnabled: false },
];

/** The filters of `SolveOptions` that decide which techniques run. */
export interface TechniqueFilter {
  maxLevel?: number | undefined;
  enabled?: readonly TechniqueId[] | undefined;
}

/**
 * Picks the registry's techniques for these options, in registry order. `enabled` replaces the
 * defaults; `maxLevel` then removes techniques above that level.
 */
export function selectTechniques(filter: TechniqueFilter): Technique[] {
  const { maxLevel = Infinity, enabled } = filter;
  return TECHNIQUE_REGISTRY.filter(({ technique, defaultEnabled }) => {
    const isOn = enabled ? enabled.includes(technique.id) : defaultEnabled;
    return isOn && technique.level <= maxLevel;
  }).map(({ technique }) => technique);
}
