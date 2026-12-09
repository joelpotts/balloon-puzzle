/// <reference types="node" />
// The engine test tsconfig has no Node types; this file needs them only for the opt-in bench.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  Mark,
  buildBoard,
  computeTargets,
  countSolutions,
  createRng,
  tilingFromCells,
} from '../../src/index.js';
import type { Board, Marks, Solution } from '../../src/index.js';
import { example5, example5Solution } from '../fixtures/example5.js';
import { randomBoard } from '../helpers/randomBoard.js';

const UNLIMITED = Infinity;

/** Builds a board from row-major piece labels and the given targets. */
function boardFromLabels(size: number, labels: number[], rows: number[], cols: number[]): Board {
  const tiling = tilingFromCells(size, labels);
  if (!tiling.ok) {
    throw new Error(`bad test tiling: ${tiling.error.code}`);
  }
  return buildBoard({ size, pieces: tiling.value, rowTargets: rows, colTargets: cols });
}

/** The same board with targets derived from a kept set. */
function withTargetsOf(board: Board, kept: Solution): Board {
  const { rows, cols } = computeTargets(board, kept);
  return buildBoard({ ...board.puzzle, rowTargets: rows, colTargets: cols });
}

function toBits(solution: Solution): string {
  return solution.map((isKept) => (isKept ? '1' : '0')).join('');
}

/** Counts solutions by trying all 2^P kept sets. */
function bruteForceCount(board: Board): number {
  const pieceCount = board.puzzle.pieces.length;
  const { rowTargets, colTargets } = board.puzzle;
  let count = 0;
  for (let bits = 0; bits < 2 ** pieceCount; bits++) {
    const kept: Solution = Array.from({ length: pieceCount }, (_, id) => ((bits >> id) & 1) === 1);
    const { rows, cols } = computeTargets(board, kept);
    if (rows.join() === rowTargets.join() && cols.join() === colTargets.join()) {
      count++;
    }
  }
  return count;
}

/** Keeps each piece with the given percent chance, using a seeded rng. */
function randomKeptSet(pieceCount: number, keepPercent: number, seed: string): Solution {
  const rng = createRng(seed);
  return Array.from({ length: pieceCount }, () => rng.int(100) < keepPercent);
}

const BRUTE_FORCE_TIMEOUT_MS = 30_000;

describe('countSolutions', () => {
  it('solves the PLAN §3.3 example uniquely', () => {
    const board = buildBoard(example5);

    const result = countSolutions(board);

    expect(result.count).toBe(1);
    expect(result.exhausted).toBe(true);
    expect(result.solutions.map(toBits)).toEqual(['01101001001011']);
    expect(result.solutions[0]).toEqual(example5Solution);
  });

  it('finds both solutions of a 2×2 block of 1×1 pieces with all targets 1', () => {
    // A B E
    // C D E
    // F F E   (E and F are forced out by their zero-target line)
    const board = boardFromLabels(3, [0, 1, 2, 3, 4, 2, 5, 5, 2], [1, 1, 0], [1, 1, 0]);

    const result = countSolutions(board);

    expect(result.count).toBe(2);
    expect(result.solutions.map(toBits).sort()).toEqual(['010100', '100010']);
  });

  it('agrees with brute force that the PLAN §3.3 example has exactly one solution', () => {
    expect(bruteForceCount(buildBoard(example5))).toBe(1);
  });

  it('counts a kept piece by its cells: a 3-wide row piece cannot make a target of 2', () => {
    // A A A
    // B C D
    // E F G
    const board = boardFromLabels(3, [0, 0, 0, 1, 2, 3, 4, 5, 6], [2, 0, 0], [1, 1, 0]);

    const result = countSolutions(board);

    expect(result.count).toBe(0);
    expect(result.solutions).toEqual([]);
    expect(result.exhausted).toBe(true);
  });

  it('reports 0 solutions when targets are individually possible but jointly impossible', () => {
    const board = buildBoard({ ...example5, colTargets: [4, 3, 2, 3, 2] });

    expect(countSolutions(board).count).toBe(0);
  });

  it('stops at the limit', () => {
    const board = boardFromLabels(3, [0, 1, 2, 3, 4, 5, 6, 7, 8], [1, 1, 1], [1, 1, 1]);

    expect(countSolutions(board, 1).count).toBe(1);
    expect(countSolutions(board, 4).count).toBe(4);
    expect(countSolutions(board, UNLIMITED).count).toBe(6);
  });

  it('returns nothing for a limit of 0', () => {
    expect(countSolutions(buildBoard(example5), 0)).toEqual({
      count: 0,
      solutions: [],
      exhausted: true,
    });
  });

  it('gives the same solutions in the same order every time', () => {
    const board = boardFromLabels(3, [0, 1, 2, 3, 4, 5, 6, 7, 8], [1, 1, 1], [1, 1, 1]);

    const first = countSolutions(board, UNLIMITED);
    const second = countSolutions(board, UNLIMITED);

    expect(second).toEqual(first);
  });

  it('reports exhausted: false and stops when the node limit is hit', () => {
    const size = 12;
    const labels = Array.from({ length: size * size }, (_, cell) => cell);
    const half = Array.from({ length: size }, () => size / 2);
    const board = boardFromLabels(size, labels, half, half);

    const result = countSolutions(board, UNLIMITED, { nodeLimit: 10 });

    expect(result.exhausted).toBe(false);
  });

  describe('startMarks', () => {
    it('treats REMOVED marks as fixed', () => {
      const board = buildBoard(example5);
      const marks: Marks = example5Solution.map(() => Mark.UNKNOWN);
      marks[1] = Mark.REMOVED; // the only solution keeps B

      expect(countSolutions(board, UNLIMITED, { startMarks: marks }).count).toBe(0);
    });

    it('treats KEPT marks as fixed and keeps them in the solutions', () => {
      const board = buildBoard(example5);
      const marks: Marks = example5Solution.map((isKept) => (isKept ? Mark.KEPT : Mark.UNKNOWN));

      const result = countSolutions(board, UNLIMITED, { startMarks: marks });

      expect(result.solutions).toEqual([example5Solution]);
    });

    it('does not change the marks it was given', () => {
      const board = buildBoard(example5);
      const marks: Marks = example5Solution.map(() => Mark.UNKNOWN);

      countSolutions(board, UNLIMITED, { startMarks: marks });

      expect(marks.every((mark) => mark === Mark.UNKNOWN)).toBe(true);
    });

    it('rejects marks of the wrong length', () => {
      expect(() => countSolutions(buildBoard(example5), 2, { startMarks: [Mark.UNKNOWN] })).toThrow(
        RangeError,
      );
    });
  });

  it(
    'matches brute force on random boards with at most 16 pieces',
    () => {
      const smallBoards = fc
        .tuple(
          fc.integer({ min: 3, max: 6 }),
          fc.array(fc.nat(1000), { minLength: 1, maxLength: 200 }),
          fc.integer({ min: 0, max: 100 }),
          fc.nat(1000),
        )
        .map(([size, randomInts, keepPercent, keptSeed]) => {
          const board = randomBoard(size, randomInts);
          const kept = randomKeptSet(board.puzzle.pieces.length, keepPercent, `kept${keptSeed}`);
          return withTargetsOf(board, kept);
        })
        .filter((board) => board.puzzle.pieces.length <= 16);

      fc.assert(
        fc.property(smallBoards, (board) => {
          const result = countSolutions(board, UNLIMITED);

          expect(result.exhausted).toBe(true);
          expect(result.count).toBeGreaterThanOrEqual(1);
          expect(result.count).toBe(bruteForceCount(board));
          for (const solution of result.solutions) {
            expect(computeTargets(board, solution)).toEqual({
              rows: board.puzzle.rowTargets,
              cols: board.puzzle.colTargets,
            });
          }
        }),
        { seed: 9, numRuns: 300 },
      );
      // Brute force over up to 2^16 kept sets per board: about 5 s alone, so the 5 s default
      // timeout failed it whenever the machine was busy.
    },
    BRUTE_FORCE_TIMEOUT_MS,
  );
});

const BENCH_SIZE = 12;
const BENCH_BOARD_COUNT = 40;
const BENCH_MAX_ATTEMPTS = 20_000;
const BENCH_KEEP_PERCENT = 50;
const BENCH_P95_BUDGET_MS = 50;
const BENCH_STOP_ONE_IN = 1; // Never split a region that already fits a piece: mostly large pieces.
const BENCH_FILTER_NODE_LIMIT = 50_000; // Skips candidates that are slow to prove unique.

/**
 * Builds 12×12 puzzles with exactly one solution without a generator: random tiling, random
 * kept set, and keep the ones that `countSolutions` (limit 2) proves unique.
 */
function buildUniqueBenchBoards(): { boards: Board[]; attempts: number } {
  const rng = createRng('bench-complete-solver');
  const boards: Board[] = [];
  let attempts = 0;
  while (boards.length < BENCH_BOARD_COUNT && attempts < BENCH_MAX_ATTEMPTS) {
    attempts++;
    const randomInts = Array.from({ length: 300 }, () => rng.int(1000));
    const empty = randomBoard(BENCH_SIZE, randomInts, BENCH_STOP_ONE_IN);
    const kept = Array.from(
      { length: empty.puzzle.pieces.length },
      () => rng.int(100) < BENCH_KEEP_PERCENT,
    );
    const board = withTargetsOf(empty, kept);
    const result = countSolutions(board, 2, { nodeLimit: BENCH_FILTER_NODE_LIMIT });
    if (result.exhausted && result.count === 1) {
      boards.push(board);
    }
  }
  return { boards, attempts };
}

describe.skipIf(!process.env.BENCH)('bench: countSolutions on 12×12', () => {
  it('times countSolutions on unique 12×12 puzzles', () => {
    const { boards, attempts } = buildUniqueBenchBoards();
    const timesMs: number[] = [];

    for (const board of boards) {
      const start = performance.now();
      countSolutions(board, 2);
      timesMs.push(performance.now() - start);
    }
    timesMs.sort((a, b) => a - b);
    const p95Ms = timesMs[Math.min(timesMs.length - 1, Math.ceil(timesMs.length * 0.95) - 1)] ?? 0;
    const medianMs = timesMs[Math.floor(timesMs.length / 2)] ?? 0;

    console.log(
      `countSolutions 12×12 unique: ${boards.length} boards from ${attempts} attempts, ` +
        `median ${medianMs.toFixed(3)} ms, p95 ${p95Ms.toFixed(3)} ms, ` +
        `max ${(timesMs.at(-1) ?? 0).toFixed(3)} ms (target p95 ${BENCH_P95_BUDGET_MS} ms)`,
    );
    expect(boards.length).toBeGreaterThan(0);
    expect(p95Ms).toBeLessThan(BENCH_P95_BUDGET_MS);
  });
});
