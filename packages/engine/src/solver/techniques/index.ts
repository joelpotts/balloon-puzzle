import type { TechniqueId, Technique, TechniqueEntry } from '../types.js';
import { lineEmptyFull } from './lineEmptyFull.js';
import { lineSaturation } from './lineSaturation.js';

/**
 * Every technique in the order the solver tries it, cheapest level first. The order is part
 * of the generator's output: changing it bumps `GENERATOR_VERSION`. Later stories append their
 * entries at the right level (BP-11: pair-subset, pair-overlap, triple-window; BP-12: band-sum
 * and contradiction, both off by default).
 */
export const TECHNIQUE_REGISTRY: readonly TechniqueEntry[] = [
  { technique: lineEmptyFull, defaultEnabled: true },
  { technique: lineSaturation, defaultEnabled: true },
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
