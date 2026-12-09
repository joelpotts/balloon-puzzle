import type { GenerateParams, Tier } from '../../src/index.js';

/** One golden input. */
export interface GoldenCase {
  seed: string;
  params: GenerateParams;
}

/** One entry of `generate.json`: an input and the output it must keep producing. */
export interface GoldenEntry extends GoldenCase {
  /** Share code of the generated puzzle. */
  code: string;
  /** One character per piece: `1` kept, `0` removed. */
  solution: string;
  tier: string;
  score: number;
  generatorVersion: number;
}

/**
 * Sizes per tier that reach the tier quickly and (nearly) every time under clue-counts-cells
 * rules (BP-39 "As built"). Easy 11-12 are slow and hard/expert are rare on small boards, so
 * those combinations are left out. Each item is `[tier, size, seedCount]`.
 */
const COMBINATIONS: readonly (readonly [Tier, number, number])[] = [
  ['easy', 5, 2],
  ['easy', 6, 2],
  ['easy', 7, 2],
  ['easy', 8, 2],
  ['easy', 9, 2],
  ['easy', 10, 2],
  ['medium', 5, 2],
  ['medium', 6, 2],
  ['medium', 7, 2],
  ['medium', 8, 2],
  ['medium', 9, 2],
  ['medium', 10, 2],
  ['medium', 11, 1],
  ['medium', 12, 1],
  ['hard', 8, 2],
  ['hard', 9, 1],
  ['hard', 10, 2],
  ['hard', 11, 2],
  ['hard', 12, 2],
  ['expert', 10, 2],
  ['expert', 11, 1],
  ['expert', 12, 2],
];

/** The 40 golden inputs, in a fixed order. Seeds are plain strings so a failure is easy to rerun. */
export const GOLDEN_CASES: readonly GoldenCase[] = COMBINATIONS.flatMap(([tier, size, count]) =>
  Array.from({ length: count }, (_, index) => ({
    seed: `golden-${tier}-${size}-${index + 1}`,
    params: { size, tier },
  })),
);
