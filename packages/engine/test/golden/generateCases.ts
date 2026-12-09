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
 * Every combination in `OFFERED` (BP-21), with a second seed for the daily schedule's
 * combinations and a few others. All of them generate in well under a second at generator v2.
 * Each item is `[tier, size, seedCount]`.
 */
const COMBINATIONS: readonly (readonly [Tier, number, number])[] = [
  ['easy', 5, 1],
  ['easy', 6, 2],
  ['easy', 7, 2],
  ['easy', 8, 1],
  ['easy', 9, 1],
  ['easy', 10, 1],
  ['easy', 11, 1],
  ['easy', 12, 1],
  ['medium', 5, 1],
  ['medium', 6, 1],
  ['medium', 7, 2],
  ['medium', 8, 2],
  ['medium', 9, 1],
  ['medium', 10, 1],
  ['medium', 11, 1],
  ['medium', 12, 2],
  ['hard', 6, 1],
  ['hard', 7, 1],
  ['hard', 8, 2],
  ['hard', 9, 2],
  ['hard', 10, 2],
  ['hard', 11, 1],
  ['hard', 12, 1],
  ['expert', 6, 1],
  ['expert', 7, 1],
  ['expert', 8, 2],
  ['expert', 9, 1],
  ['expert', 10, 2],
  ['expert', 11, 1],
  ['expert', 12, 1],
];

/** The 40 golden inputs, in a fixed order. Seeds are plain strings so a failure is easy to rerun. */
export const GOLDEN_CASES: readonly GoldenCase[] = COMBINATIONS.flatMap(([tier, size, count]) =>
  Array.from({ length: count }, (_, index) => ({
    seed: `golden-${tier}-${size}-${index + 1}`,
    params: { size, tier },
  })),
);
