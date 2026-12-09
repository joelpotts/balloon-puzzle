/// <reference types="node" />
// The engine test tsconfig has no Node types; this file needs them only for the opt-in bench.
import { describe, expect, it } from 'vitest';

import { Mark, buildBoard, nextStep, solveLogically } from '../../src/index.js';
import type { Board, Marks, Piece } from '../../src/index.js';
import { example5, example5Solution } from '../fixtures/example5.js';

const board = buildBoard(example5);
const PIECE_COUNT = example5.pieces.length;
const PIECE_A = 0;
const PIECE_B = 1;
const PIECE_C = 2;
const PIECE_D = 3;

/** Marks for `pieceCount` pieces: `UNKNOWN` unless overridden. */
function marksWith(pieceCount: number, overrides: Record<number, Mark> = {}): Marks {
  return Array.from({ length: pieceCount }, (_, id) => overrides[id] ?? Mark.UNKNOWN);
}

/** A board of `size`×`size` single-cell pieces, so piece id is `row * size + col`. */
function singleCellBoard(size: number, rowTargets: number[], colTargets: number[]): Board {
  const pieces: Piece[] = Array.from({ length: size * size }, (_, id) => ({
    id,
    row: Math.floor(id / size),
    col: id % size,
    width: 1,
    height: 1,
  }));
  return buildBoard({ size, pieces, rowTargets, colTargets });
}

const keptAD = marksWith(PIECE_COUNT, { [PIECE_A]: Mark.KEPT, [PIECE_D]: Mark.KEPT });
const removedABC = marksWith(PIECE_COUNT, {
  [PIECE_A]: Mark.REMOVED,
  [PIECE_B]: Mark.REMOVED,
  [PIECE_C]: Mark.REMOVED,
});

describe('solveLogically', () => {
  it('gets stuck on example5 at level 1 without any step', () => {
    const result = solveLogically(board, { maxLevel: 1 });

    expect(result.status).toBe('stuck');
    expect(result.steps).toEqual([]);
  });

  it('solves example5 at level 1 once A and D are kept, in the documented order', () => {
    const result = solveLogically(board, { maxLevel: 1, startMarks: keptAD });

    const summary = result.steps.map((step) => ({
      lines: step.lines,
      decisions: step.decisions.map(({ piece, value }) => [piece, value]),
    }));
    expect(result.status).toBe('solved');
    expect(summary).toEqual([
      { lines: [5], decisions: [[9, Mark.REMOVED]] },
      {
        lines: [6],
        decisions: [
          [4, Mark.REMOVED],
          [5, Mark.REMOVED],
          [8, Mark.REMOVED],
        ],
      },
      {
        lines: [2],
        decisions: [
          [6, Mark.KEPT],
          [7, Mark.KEPT],
        ],
      },
      { lines: [7], decisions: [[1, Mark.KEPT]] },
      { lines: [0], decisions: [[2, Mark.REMOVED]] },
    ]);
    expect(result.marks.map((mark) => mark === Mark.KEPT)).toEqual(example5Solution);
  });

  it('uses line-empty-full first for a row with target 0', () => {
    const zeroRow = singleCellBoard(3, [0, 2, 1], [1, 1, 1]);

    const result = solveLogically(zeroRow);

    expect(result.steps[0]).toEqual({
      technique: 'line-empty-full',
      level: 1,
      lines: [0],
      decisions: [0, 1, 2].map((piece) => ({ piece, value: Mark.REMOVED })),
      detail: { target: 0, count: 3 },
    });
  });

  it('keeps a whole untouched line whose target equals its piece count', () => {
    const fullRow = singleCellBoard(3, [3, 1, 1], [2, 2, 1]);

    const step = nextStep(fullRow, marksWith(9));

    expect(step?.technique).toBe('line-empty-full');
    expect(step?.decisions.every(({ value }) => value === Mark.KEPT)).toBe(true);
  });

  it('applies line-saturation, not line-empty-full, to a line with a decided piece', () => {
    const result = solveLogically(board, { maxLevel: 1, startMarks: keptAD });

    expect(result.steps.map((step) => step.technique)).toEqual(
      Array.from({ length: 5 }, () => 'line-saturation'),
    );
    expect(result.steps[0]?.detail).toEqual({ target: 2, kept: 2, unknown: 1 });
  });

  it('returns contradiction for start marks that break a target', () => {
    expect(solveLogically(board, { startMarks: removedABC }).status).toBe('contradiction');
  });

  it('returns stuck when the step limit is reached', () => {
    const result = solveLogically(board, { maxLevel: 1, startMarks: keptAD, stepLimit: 2 });

    expect(result.status).toBe('stuck');
    expect(result.steps).toHaveLength(2);
  });

  it('reports solved when the puzzle is finished in exactly the step limit', () => {
    const result = solveLogically(board, { maxLevel: 1, startMarks: keptAD, stepLimit: 5 });

    expect(result.status).toBe('solved');
    expect(result.steps).toHaveLength(5);
  });

  it('only uses the techniques in the enabled list', () => {
    const result = solveLogically(board, { startMarks: keptAD, enabled: ['line-empty-full'] });

    expect(result.status).toBe('stuck');
    expect(result.steps).toEqual([]);
  });

  it('does not change the start marks it is given', () => {
    const start = [...keptAD];

    solveLogically(board, { maxLevel: 1, startMarks: start });

    expect(start).toEqual(keptAD);
  });

  it('is deterministic', () => {
    const options = { maxLevel: 1, startMarks: keptAD };

    expect(solveLogically(board, options)).toEqual(solveLogically(board, options));
  });
});

describe('nextStep', () => {
  it('returns the first step solveLogically would take', () => {
    const options = { maxLevel: 1, startMarks: keptAD };

    expect(nextStep(board, keptAD, options)).toEqual(solveLogically(board, options).steps[0]);
  });

  it('returns null when stuck', () => {
    expect(nextStep(board, marksWith(PIECE_COUNT), { maxLevel: 1 })).toBeNull();
  });

  it('returns null when solved', () => {
    const solved = example5Solution.map((isKept) => (isKept ? Mark.KEPT : Mark.REMOVED));

    expect(nextStep(board, solved)).toBeNull();
  });

  it('returns null when the marks contradict a target', () => {
    expect(nextStep(board, removedABC)).toBeNull();
  });
});

const BENCH_SIZE = 10;
const BENCH_ITERATIONS = 200;
const BENCH_BUDGET_MS = 20;

describe.skipIf(!process.env.BENCH)('bench: solveLogically on 10×10', () => {
  it('times a 10×10 board of single-cell pieces', () => {
    // Even rows empty, odd rows full: every line gets decided by level-1 steps.
    const rowTargets = Array.from({ length: BENCH_SIZE }, (_, r) => (r % 2 === 0 ? 0 : BENCH_SIZE));
    const colTargets = Array.from({ length: BENCH_SIZE }, () => BENCH_SIZE / 2);
    const benchBoard = singleCellBoard(BENCH_SIZE, rowTargets, colTargets);
    let stepCount = 0;

    const start = performance.now();
    for (let iteration = 0; iteration < BENCH_ITERATIONS; iteration++) {
      stepCount += solveLogically(benchBoard).steps.length;
    }
    const meanMs = (performance.now() - start) / BENCH_ITERATIONS;

    console.log(`solveLogically 10×10: ${meanMs.toFixed(3)} ms per call (target 20 ms)`);
    expect(stepCount).toBeGreaterThan(0);
    expect(meanMs).toBeLessThan(BENCH_BUDGET_MS);
  });
});
