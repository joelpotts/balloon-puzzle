/// <reference types="node" />
// The engine test tsconfig has no Node types; this file needs them only for the opt-in bench.
import { describe, expect, it } from 'vitest';

import {
  Mark,
  PROFILES,
  buildBoard,
  computeTargets,
  countSolutions,
  createRng,
  nextStep,
  randomTiling,
  solveLogically,
} from '../../src/index.js';
import type { Board, Step, Tier } from '../../src/index.js';
import { example5 } from '../fixtures/example5.js';

const board = buildBoard(example5);
const { KEPT, REMOVED } = Mark;

/** A step as `[technique, lines, [piece, value][]]`, for compact log assertions. */
function summarise(step: Step): [string, number[], [number, Mark][]] {
  return [step.technique, step.lines, step.decisions.map(({ piece, value }) => [piece, value])];
}

describe('window techniques on example5 (PLAN.md §4 solve log)', () => {
  it('solves example5 with exactly the documented log', () => {
    const result = solveLogically(board);

    expect(result.status).toBe('solved');
    expect(result.steps.map(summarise)).toEqual([
      ['line-saturation', [3], [[9, REMOVED]]],
      [
        'line-saturation',
        [7],
        [
          [1, KEPT],
          [7, KEPT],
          [12, KEPT],
        ],
      ],
      ['line-saturation', [6], [[6, REMOVED]]],
      [
        'pair-overlap',
        [1, 2],
        [
          [2, KEPT],
          [8, REMOVED],
        ],
      ],
      [
        'line-saturation',
        [0],
        [
          [0, REMOVED],
          [3, REMOVED],
        ],
      ],
      ['line-saturation', [3], [[10, KEPT]]],
      ['line-saturation', [9], [[5, REMOVED]]],
      ['line-saturation', [1], [[4, KEPT]]],
      ['line-saturation', [5], [[11, REMOVED]]],
      ['line-saturation', [4], [[13, KEPT]]],
    ]);
  });

  it('uses exactly one pair-overlap step and no line-fit, pair-subset or triple-window step', () => {
    const techniques = solveLogically(board).steps.map((step) => step.technique);

    expect(techniques.filter((id) => id === 'pair-overlap')).toHaveLength(1);
    expect(techniques).not.toContain('line-fit');
    expect(techniques).not.toContain('pair-subset');
    expect(techniques).not.toContain('triple-window');
  });

  it('finds no line-fit or pair-subset step where saturation gets stuck', () => {
    const stuck = solveLogically(board, { maxLevel: 1 }).marks;

    expect(nextStep(board, stuck, { enabled: ['line-fit', 'pair-subset'] })).toBeNull();
  });

  it('explains the pair-overlap step with kMin, kMax, needs and the shared pieces', () => {
    const overlapStep = solveLogically(board).steps[3];

    // Row 2 (C, E, F) needs 2 cells and row 3 (E, F, I) needs 1; they share E and F.
    expect(overlapStep?.detail).toMatchObject({
      needs: [2, 1],
      shared: [4, 5],
      kMin: 1,
      kMax: 1,
    });
  });

  it('is stuck at level 2 after the three saturation steps', () => {
    const result = solveLogically(board, { maxLevel: 2 });

    expect(result.status).toBe('stuck');
    expect(result.steps.map((step) => step.technique)).toEqual(
      Array.from({ length: 3 }, () => 'line-saturation'),
    );
  });
});

const BENCH_SIZE = 10;
const BENCH_BOARDS_PER_TIER = 60;
const BENCH_TIERS: Tier[] = ['medium', 'hard', 'expert'];
const BENCH_KEEP_PERCENT = 50;
const BENCH_P95_BUDGET_MS = 20;
const BENCH_FILTER_NODE_LIMIT = 50_000;

/**
 * Unique 10×10 puzzles that the full T1–T5 solver finishes, standing in for graded puzzles
 * until the generator exists: profile tiling, random kept set, proven unique.
 */
function buildSolvableBenchBoards(): Board[] {
  const rng = createRng('bench-window-techniques');
  const boards: Board[] = [];
  for (const tier of BENCH_TIERS) {
    let found = 0;
    while (found < BENCH_BOARDS_PER_TIER) {
      const pieces = randomTiling(BENCH_SIZE, PROFILES[tier], rng);
      const zeros = new Array<number>(BENCH_SIZE).fill(0);
      const empty = buildBoard({ size: BENCH_SIZE, pieces, rowTargets: zeros, colTargets: zeros });
      const kept = pieces.map(() => rng.int(100) < BENCH_KEEP_PERCENT);
      const { rows, cols } = computeTargets(empty, kept);
      const candidate = buildBoard({ ...empty.puzzle, rowTargets: rows, colTargets: cols });
      const uniqueness = countSolutions(candidate, 2, { nodeLimit: BENCH_FILTER_NODE_LIMIT });
      if (uniqueness.count === 1 && solveLogically(candidate).status === 'solved') {
        boards.push(candidate);
        found++;
      }
    }
  }
  return boards;
}

describe.skipIf(!process.env.BENCH)('bench: solveLogically with window techniques', () => {
  it('stays under 20 ms p95 on solvable 10×10 puzzles', () => {
    const boards = buildSolvableBenchBoards();
    const timesMs: number[] = [];

    for (const benchBoard of boards) {
      const start = performance.now();
      solveLogically(benchBoard);
      timesMs.push(performance.now() - start);
    }
    timesMs.sort((a, b) => a - b);
    const p95Ms = timesMs[Math.ceil(timesMs.length * 0.95) - 1] ?? 0;
    const medianMs = timesMs[Math.floor(timesMs.length / 2)] ?? 0;

    console.log(
      `solveLogically 10×10 (T1–T5): ${boards.length} boards, median ${medianMs.toFixed(3)} ms, ` +
        `p95 ${p95Ms.toFixed(3)} ms, max ${(timesMs.at(-1) ?? 0).toFixed(3)} ms ` +
        `(target p95 ${BENCH_P95_BUDGET_MS} ms)`,
    );
    expect(p95Ms).toBeLessThan(BENCH_P95_BUDGET_MS);
  });
});

describe('pair techniques and parallel lines (PLAN.md §2 fact 2, §4 T3/T4)', () => {
  /** Random 6×6 puzzles with a random kept set, run with only level 1 plus one pair technique. */
  function pairSteps(technique: 'pair-subset' | 'pair-overlap'): Step[] {
    const rng = createRng(`parallel-${technique}`);
    const steps: Step[] = [];
    for (let run = 0; run < 300; run++) {
      const pieces = randomTiling(6, PROFILES.hard, rng);
      const zeros = new Array<number>(6).fill(0);
      const empty = buildBoard({ size: 6, pieces, rowTargets: zeros, colTargets: zeros });
      const kept = pieces.map(() => rng.int(2) === 1);
      const { rows, cols } = computeTargets(empty, kept);
      const puzzleBoard = buildBoard({ ...empty.puzzle, rowTargets: rows, colTargets: cols });
      const result = solveLogically(puzzleBoard, {
        enabled: ['line-empty-full', 'line-saturation', technique],
      });
      steps.push(...result.steps.filter((step) => step.technique === technique));
    }
    return steps;
  }

  const isParallel = ([a, b]: number[]): boolean => a! < 6 === b! < 6;

  it('uses pair-subset only on two rows or two columns', () => {
    const steps = pairSteps('pair-subset');

    expect(steps.length).toBeGreaterThan(0);
    expect(steps.every((step) => isParallel(step.lines))).toBe(true);
  });

  it('gives pair-overlap kMin/kMax only for parallel lines', () => {
    const steps = pairSteps('pair-overlap');

    expect(steps.length).toBeGreaterThan(0);
    for (const step of steps) {
      expect('kMin' in (step.detail ?? {}), String(step.lines)).toBe(isParallel(step.lines));
    }
  });
});
