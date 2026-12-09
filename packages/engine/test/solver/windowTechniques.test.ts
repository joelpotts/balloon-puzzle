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
  randomTiling,
  solveLogically,
} from '../../src/index.js';
import type { Board, Step, Tier } from '../../src/index.js';
import { createContext } from '../../src/solver/logical.js';
import { isSubsetOf } from '../../src/solver/shareGraph.js';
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
      [
        'pair-overlap',
        [3, 4],
        [
          [3, KEPT],
          [9, REMOVED],
        ],
      ],
      ['line-saturation', [5], [[0, KEPT]]],
      [
        'line-saturation',
        [6],
        [
          [4, REMOVED],
          [5, REMOVED],
          [8, REMOVED],
        ],
      ],
      [
        'line-saturation',
        [2],
        [
          [6, KEPT],
          [7, KEPT],
        ],
      ],
      ['line-saturation', [7], [[1, KEPT]]],
      ['line-saturation', [0], [[2, REMOVED]]],
    ]);
  });

  it('uses exactly one pair-overlap step and no pair-subset or triple-window step', () => {
    const techniques = solveLogically(board).steps.map((step) => step.technique);

    expect(techniques.filter((id) => id === 'pair-overlap')).toHaveLength(1);
    expect(techniques).not.toContain('pair-subset');
    expect(techniques).not.toContain('triple-window');
  });

  it('starts with no subset relation among the unknown sets that share a piece', () => {
    const ctx = createContext(
      board,
      board.puzzle.pieces.map(() => Mark.UNKNOWN),
    );

    const subsetPairs: [number, number][] = [];
    for (const [a, unknownA] of ctx.unknown.entries()) {
      for (const [b, unknownB] of ctx.unknown.entries()) {
        const sharesPiece = unknownA.some((piece) => unknownB.includes(piece));
        if (a !== b && sharesPiece && isSubsetOf(unknownA, unknownB)) {
          subsetPairs.push([a, b]);
        }
      }
    }

    expect(subsetPairs).toEqual([]);
  });

  it('explains the pair-overlap step with kMin, kMax, needs and the shared pieces', () => {
    const [firstStep] = solveLogically(board).steps;

    // Row 4 (D, H, I) needs 2 and row 5 (H, I, J) needs 1; they share H and I.
    expect(firstStep?.detail).toMatchObject({
      needs: [2, 1],
      shared: [7, 8],
      kMin: 1,
      kMax: 1,
    });
  });

  it('finds nothing at level 2 from the start, so it is stuck', () => {
    const result = solveLogically(board, { maxLevel: 2 });

    expect(result.status).toBe('stuck');
    expect(result.steps).toEqual([]);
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
