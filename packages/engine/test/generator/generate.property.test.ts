/// <reference types="node" />
// The engine test tsconfig has no Node types; this file needs them only for the NIGHTLY flag.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  Mark,
  buildBoard,
  computeTargets,
  countSolutions,
  generate,
  solveLogically,
  validatePuzzle,
} from '../../src/index.js';
import type { Tier } from '../../src/index.js';

const RUN_COUNT = process.env.NIGHTLY ? 5000 : 200;
const TEST_TIMEOUT_MS = process.env.NIGHTLY ? 3_600_000 : 120_000;
/**
 * Sizes per tier that the generator reaches reliably since the BP-21 calibration (generator v2,
 * `OFFERED` in src/generator/availability.ts: every tier from 6×6, easy and medium from 5×5).
 * Capped at 10×10 to keep the default run fast; 11×11 and 12×12 are covered by the goldens.
 */
const SIZES_BY_TIER: Record<Tier, { min: number; max: number }> = {
  easy: { min: 5, max: 10 },
  medium: { min: 5, max: 10 },
  hard: { min: 6, max: 10 },
  expert: { min: 6, max: 10 },
};
const TIERS = Object.keys(SIZES_BY_TIER) as Tier[];
/** Half the width of the score band, centred on a score the tier is known to reach. */
const BAND_HALF_WIDTH = 6;
/**
 * Attempts for the banded run. A band around an outlier score can be out of reach, and then the
 * default 2000 attempts took minutes on big expert boards; a miss still has to be a score miss.
 */
const BANDED_MAX_ATTEMPTS = 400;

/** `[size, tier]` with the size drawn from the tier's tested range. */
const sizeAndTier: fc.Arbitrary<[number, Tier]> = fc
  .constantFrom(...TIERS)
  .chain((tier) => fc.integer(SIZES_BY_TIER[tier]).map((size): [number, Tier] => [size, tier]));

const seedArbitrary = fc.string({
  unit: fc.constantFrom(...'abcdefxyz0123456789#:-'),
  maxLength: 16,
});

describe('generate (property 2, PLAN §8)', () => {
  it(
    'gives a valid, unique, logically solvable puzzle of the requested tier',
    () => {
      const property = fc.property(sizeAndTier, seedArbitrary, ([size, tier], seed) => {
        const result = generate(seed, { size, tier });

        expect(result.ok).toBe(true);
        if (!result.ok) {
          return;
        }
        const { puzzle, solution, grade } = result.value;
        expect(validatePuzzle(puzzle).ok).toBe(true);
        const board = buildBoard(puzzle);
        expect(computeTargets(board, solution)).toEqual({
          rows: puzzle.rowTargets,
          cols: puzzle.colTargets,
        });
        expect(countSolutions(board, 2)).toMatchObject({ count: 1, exhausted: true });
        const solved = solveLogically(board, {
          enabled: [
            'line-empty-full',
            'line-saturation',
            'line-fit',
            'pair-subset',
            'pair-overlap',
            'triple-window',
            ...(tier === 'expert' ? (['contradiction'] as const) : []),
          ],
        });
        expect(solved.status).toBe('solved');
        expect(solved.marks).toEqual(solution.map((kept) => (kept ? Mark.KEPT : Mark.REMOVED)));
        expect(grade.tier).toBe(tier);
      });

      fc.assert(property, { seed: 15, numRuns: RUN_COUNT });
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'keeps the score inside a requested band, or fails only on score misses',
    () => {
      const property = fc.property(sizeAndTier, seedArbitrary, ([size, tier], seed) => {
        const open = generate(seed, { size, tier });
        expect(open.ok).toBe(true);
        const reachedScore = open.ok ? open.value.grade.score : 0;
        const minScore = reachedScore - BAND_HALF_WIDTH;
        const maxScore = reachedScore + BAND_HALF_WIDTH;

        const banded = generate(`${seed}b`, {
          size,
          tier,
          minScore,
          maxScore,
          maxAttempts: BANDED_MAX_ATTEMPTS,
        });

        // A band around an outlier score (common for expert, where one contradiction step
        // weighs 25) may be out of reach; then every miss must be a score miss or a tier miss.
        if (!banded.ok) {
          expect(banded.error.code).toBe('GENERATION_FAILED');
          expect(banded.error.message).toContain('scoreMiss');
          return;
        }
        const { score, tier: bandedTier } = banded.value.grade;
        expect(score).toBeGreaterThanOrEqual(minScore);
        expect(score).toBeLessThanOrEqual(maxScore);
        expect(bandedTier).toBe(tier);
      });

      fc.assert(property, { seed: 16, numRuns: RUN_COUNT / 4 });
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'returns the same puzzle for a band around the score the open run reached',
    () => {
      const property = fc.property(sizeAndTier, seedArbitrary, ([size, tier], seed) => {
        const open = generate(seed, { size, tier });
        const score = open.ok ? open.value.grade.score : 0;

        // Earlier attempts were rejected for reasons a band cannot change, so the band
        // accepts exactly the open run's puzzle.
        const banded = generate(seed, { size, tier, minScore: score, maxScore: score });

        expect(banded.ok && banded.value.puzzle).toEqual(open.ok && open.value.puzzle);
        expect(banded.ok && banded.value.attempts).toBe(open.ok && open.value.attempts);
      });

      fc.assert(property, { seed: 17, numRuns: RUN_COUNT / 4 });
    },
    TEST_TIMEOUT_MS,
  );
});
