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
const TIERS: Tier[] = ['easy', 'medium', 'hard', 'expert'];
const MIN_SIZE = 5;
const MAX_SIZE = 10;
/** Half the width of the score band, centred on a score the tier is known to reach. */
const BAND_HALF_WIDTH = 6;

const seedArbitrary = fc.string({
  unit: fc.constantFrom(...'abcdefxyz0123456789#:-'),
  maxLength: 16,
});

describe('generate (property 2, PLAN §8)', () => {
  it(
    'gives a valid, unique, logically solvable puzzle of the requested tier',
    () => {
      const property = fc.property(
        fc.integer({ min: MIN_SIZE, max: MAX_SIZE }),
        fc.constantFrom(...TIERS),
        seedArbitrary,
        (size, tier, seed) => {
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
              'pair-subset',
              'pair-overlap',
              'triple-window',
              ...(tier === 'expert' ? (['contradiction'] as const) : []),
            ],
          });
          expect(solved.status).toBe('solved');
          expect(solved.marks).toEqual(solution.map((kept) => (kept ? Mark.KEPT : Mark.REMOVED)));
          expect(grade.tier).toBe(tier);
        },
      );

      fc.assert(property, { seed: 15, numRuns: RUN_COUNT });
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'keeps the score inside a requested band',
    () => {
      const property = fc.property(
        fc.integer({ min: MIN_SIZE, max: MAX_SIZE }),
        fc.constantFrom(...TIERS),
        seedArbitrary,
        (size, tier, seed) => {
          const open = generate(seed, { size, tier });
          expect(open.ok).toBe(true);
          const reachedScore = open.ok ? open.value.grade.score : 0;
          const minScore = reachedScore - BAND_HALF_WIDTH;
          const maxScore = reachedScore + BAND_HALF_WIDTH;

          const banded = generate(`${seed}b`, { size, tier, minScore, maxScore });

          expect(banded.ok).toBe(true);
          const score = banded.ok ? banded.value.grade.score : -1;
          expect(score).toBeGreaterThanOrEqual(minScore);
          expect(score).toBeLessThanOrEqual(maxScore);
          expect(banded.ok && banded.value.grade.tier).toBe(tier);
        },
      );

      fc.assert(property, { seed: 16, numRuns: RUN_COUNT / 4 });
    },
    TEST_TIMEOUT_MS,
  );
});
