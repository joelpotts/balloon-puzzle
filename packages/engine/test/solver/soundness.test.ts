/// <reference types="node" />
// The engine test tsconfig has no Node types; this file needs them only to read NIGHTLY.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  Mark,
  buildBoard,
  computeTargets,
  countSolutions,
  solveLogically,
} from '../../src/index.js';
import type { Board, Marks, Solution, Step, TechniqueId } from '../../src/index.js';
import { randomBoard } from '../helpers/randomBoard.js';

/** PLAN.md §8: 500 runs in CI, 10,000 in the nightly run (`NIGHTLY=1`). */
const RUN_COUNT = process.env.NIGHTLY ? 10_000 : 500;
/** The nightly run takes tens of seconds per property, far past Vitest's 5 s default. */
const TEST_TIMEOUT_MS = process.env.NIGHTLY ? 600_000 : 30_000;
const MAX_SIZE = 6;

/** Every technique, including the opt-in band-sum and contradiction (BP-12). Targets count cells. */
const SOUND_TECHNIQUES: TechniqueId[] = [
  'line-empty-full',
  'line-saturation',
  'line-fit',
  'pair-subset',
  'pair-overlap',
  'triple-window',
  'band-sum',
  'contradiction',
];
/**
 * Techniques that reliably fire with `SOUND_TECHNIQUES` on these boards. Cell clues are so
 * informative that the window techniques rarely get a turn after level 1 and line-fit, so each
 * technique is also checked on its own, after level 1 only (`SINGLE_TECHNIQUES`).
 */
const CHECKED_TECHNIQUES: TechniqueId[] = ['line-saturation', 'line-fit', 'contradiction'];
const LEVEL_1_TECHNIQUES: TechniqueId[] = ['line-empty-full', 'line-saturation'];
const SINGLE_TECHNIQUES: TechniqueId[] = [
  'line-fit',
  'pair-subset',
  'pair-overlap',
  'triple-window',
  'band-sum',
  'contradiction',
];

interface Case {
  board: Board;
  kept: Solution;
  /** Indexes into the pieces: which ones start decided (as in `kept`). */
  revealed: boolean[];
}

/** Random board (N ≤ 6), random kept set (targets follow from it), random revealed pieces. */
const cases: fc.Arbitrary<Case> = fc
  .tuple(
    fc.integer({ min: 3, max: MAX_SIZE }),
    fc.array(fc.nat(1000), { minLength: 1, maxLength: 200 }),
    fc.array(fc.boolean(), { minLength: MAX_SIZE * MAX_SIZE, maxLength: MAX_SIZE * MAX_SIZE }),
    fc.array(fc.nat(9), { minLength: MAX_SIZE * MAX_SIZE, maxLength: MAX_SIZE * MAX_SIZE }),
  )
  .map(([size, randomInts, keptBits, revealDigits]) => {
    const empty = randomBoard(size, randomInts);
    const pieceCount = empty.puzzle.pieces.length;
    const kept = keptBits.slice(0, pieceCount);
    const { rows, cols } = computeTargets(empty, kept);
    const board = buildBoard({ ...empty.puzzle, rowTargets: rows, colTargets: cols });
    // About one piece in five starts decided, so later techniques get exercised too.
    const revealed = revealDigits.slice(0, pieceCount).map((digit) => digit < 2);
    return { board, kept, revealed };
  });

function revealedMarks({ kept, revealed }: Case): Marks {
  return kept.map((isKept, piece) => {
    if (!revealed[piece]) {
      return Mark.UNKNOWN;
    }
    return isKept ? Mark.KEPT : Mark.REMOVED;
  });
}

/** Every solution of the board that agrees with the start marks (complete search). */
function allSolutions(board: Board, startMarks: Marks): Solution[] {
  const result = countSolutions(board, Infinity, { startMarks });
  expect(result.exhausted).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  return result.solutions;
}

/** Expects every decision of every step to hold in every solution. */
function expectStepsAgreeWithSolutions(
  steps: readonly Step[],
  solutions: readonly Solution[],
): void {
  for (const step of steps) {
    for (const { piece, value } of step.decisions) {
      const isKept = value === Mark.KEPT;
      for (const solution of solutions) {
        expect(solution[piece], `${step.technique} lines ${step.lines.join(',')}`).toBe(isKept);
      }
    }
  }
}

function expectUniqueSolutionWhenSolved(
  status: string,
  marks: Marks,
  solutions: readonly Solution[],
): void {
  if (status !== 'solved') {
    return;
  }
  expect(solutions).toHaveLength(1);
  expect(marks.map((mark) => mark === Mark.KEPT)).toEqual(solutions[0]);
}

/**
 * Checks the soundness property from partly decided marks with these techniques, and counts
 * how often each technique fired.
 */
function countStepsWhileCheckingSoundness(
  enabled: TechniqueId[],
  seed: number,
): Map<TechniqueId, number> {
  const stepCounts = new Map<TechniqueId, number>();
  fc.assert(
    fc.property(cases, (testCase) => {
      const startMarks = revealedMarks(testCase);
      const solutions = allSolutions(testCase.board, startMarks);

      const result = solveLogically(testCase.board, { enabled, startMarks });

      expect(result.status).not.toBe('contradiction');
      expectStepsAgreeWithSolutions(result.steps, solutions);
      expectUniqueSolutionWhenSolved(result.status, result.marks, solutions);
      for (const { technique } of result.steps) {
        stepCounts.set(technique, (stepCounts.get(technique) ?? 0) + 1);
      }
    }),
    { seed, numRuns: RUN_COUNT },
  );
  return stepCounts;
}

describe('solver soundness (PLAN.md §8 property 3)', () => {
  it(
    'only makes decisions that hold in every solution, from all-unknown',
    () => {
      fc.assert(
        fc.property(cases, ({ board }) => {
          const startMarks = board.puzzle.pieces.map(() => Mark.UNKNOWN);
          const solutions = allSolutions(board, startMarks);

          const result = solveLogically(board, { enabled: SOUND_TECHNIQUES });

          expect(result.status).not.toBe('contradiction');
          expectStepsAgreeWithSolutions(result.steps, solutions);
          expectUniqueSolutionWhenSolved(result.status, result.marks, solutions);
        }),
        { seed: 11, numRuns: RUN_COUNT },
      );
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'only makes decisions that hold in every solution, from partly decided marks',
    () => {
      const stepCounts = countStepsWhileCheckingSoundness(SOUND_TECHNIQUES, 12);

      // The property is only meaningful if the techniques actually fired.
      for (const technique of CHECKED_TECHNIQUES) {
        expect(stepCounts.get(technique) ?? 0, technique).toBeGreaterThan(0);
      }
    },
    TEST_TIMEOUT_MS,
  );

  it.each(SINGLE_TECHNIQUES)(
    'only makes %s decisions that hold in every solution, after level 1 only',
    (technique) => {
      const stepCounts = countStepsWhileCheckingSoundness([...LEVEL_1_TECHNIQUES, technique], 13);

      expect(stepCounts.get(technique) ?? 0).toBeGreaterThan(0);
    },
    TEST_TIMEOUT_MS,
  );
});
