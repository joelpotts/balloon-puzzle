import type { Tier } from './types.js';

/**
 * Score weight of one solver step, by technique level (PLAN.md §3.8).
 * Changing it changes generator output, so it bumps `GENERATOR_VERSION`.
 */
export const LEVEL_WEIGHTS = { 1: 1, 2: 3, 3: 6, 4: 12, 5: 25 } as const;

/** What a tier rule looks at: the hardest level used and `H(k)`, the steps of level ≥ k. */
export interface GradeStats {
  maxLevel: number;
  /** `H(level)`: the number of steps whose level is at least `level`. */
  stepsAtLeast: (level: number) => number;
}

/** One tier rule: a tier and the predicate that selects it. */
export interface TierRule {
  tier: Tier;
  when: (stats: GradeStats) => boolean;
}

/**
 * Tier rules (PLAN.md §3.8), evaluated top to bottom; the first match wins. Kept as data plus
 * small predicates so calibration only edits this table. Changing it bumps `GENERATOR_VERSION`.
 */
export const TIER_RULES: readonly TierRule[] = [
  {
    tier: 'expert',
    when: (stats) => stats.maxLevel === 5 || (stats.maxLevel === 4 && stats.stepsAtLeast(4) >= 2),
  },
  {
    tier: 'hard',
    when: (stats) =>
      (stats.maxLevel === 4 && stats.stepsAtLeast(4) === 1) ||
      (stats.maxLevel === 3 && stats.stepsAtLeast(3) >= 2),
  },
  {
    tier: 'medium',
    when: (stats) => stats.maxLevel === 2 || (stats.maxLevel === 3 && stats.stepsAtLeast(3) === 1),
  },
  { tier: 'easy', when: (stats) => stats.maxLevel <= 1 },
];
