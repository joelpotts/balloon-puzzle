/// <reference types="node" />
// The engine test tsconfig has no Node types; this file needs them only for the opt-in bench.
import { describe, expect, it } from 'vitest';

import { Mark, buildBoard, nextStep, solveLogically, tilingFromCells } from '../../src/index.js';
import type { Marks } from '../../src/index.js';
import { example5, example5Solution } from '../fixtures/example5.js';
import { singleCellBoard } from '../helpers/singleCellBoard.js';

const board = buildBoard(example5);
const PIECE_COUNT = example5.pieces.length;
const PIECE_A = 0;
const PIECE_B = 1;
const PIECE_C = 2;
const LEVEL_1_STEPS_FROM_KEPT_C = 10;

/** Marks for `pieceCount` pieces: `UNKNOWN` unless overridden. */
function marksWith(pieceCount: number, overrides: Record<number, Mark> = {}): Marks {
  return Array.from({ length: pieceCount }, (_, id) => overrides[id] ?? Mark.UNKNOWN);
}

// Keeping C is what the pair-overlap step of PLAN.md §4 proves; after it, level 1 is enough.
const keptC = marksWith(PIECE_COUNT, { [PIECE_C]: Mark.KEPT });
const removedABC = marksWith(PIECE_COUNT, {
  [PIECE_A]: Mark.REMOVED,
  [PIECE_B]: Mark.REMOVED,
  [PIECE_C]: Mark.REMOVED,
});

describe('solveLogically', () => {
  it('gets stuck on example5 at level 1 after the three saturation steps of PLAN.md §4', () => {
    const result = solveLogically(board, { maxLevel: 1 });

    expect(result.status).toBe('stuck');
    expect(result.steps.map((step) => step.lines)).toEqual([[3], [7], [6]]);
  });

  it('solves example5 at level 1 once C is kept, in the expected order', () => {
    const result = solveLogically(board, { maxLevel: 1, startMarks: keptC });

    const summary = result.steps.map((step) => ({
      lines: step.lines,
      decisions: step.decisions.map(({ piece, value }) => [piece, value]),
    }));
    expect(result.status).toBe('solved');
    expect(summary).toEqual([
      { lines: [3], decisions: [[9, Mark.REMOVED]] },
      {
        lines: [7],
        decisions: [
          [1, Mark.KEPT],
          [7, Mark.KEPT],
          [12, Mark.KEPT],
        ],
      },
      {
        lines: [0],
        decisions: [
          [0, Mark.REMOVED],
          [3, Mark.REMOVED],
        ],
      },
      { lines: [6], decisions: [[6, Mark.REMOVED]] },
      { lines: [8], decisions: [[8, Mark.REMOVED]] },
      { lines: [3], decisions: [[10, Mark.KEPT]] },
      { lines: [9], decisions: [[5, Mark.REMOVED]] },
      { lines: [1], decisions: [[4, Mark.KEPT]] },
      { lines: [5], decisions: [[11, Mark.REMOVED]] },
      { lines: [4], decisions: [[13, Mark.KEPT]] },
    ]);
    expect(result.marks.map((mark) => mark === Mark.KEPT)).toEqual(example5Solution);
  });

  it('removes only the pieces that cover more cells than the line needs', () => {
    // Row 4 needs 1 cell: J covers 3 of them, I and K one each.
    const step = nextStep(board, marksWith(PIECE_COUNT), { maxLevel: 1 });

    expect(step).toEqual({
      technique: 'line-saturation',
      level: 1,
      lines: [3],
      decisions: [{ piece: 9, value: Mark.REMOVED }],
      detail: { target: 1, kept: 0, need: 1, cap: 5, weights: [1, 3, 1] },
    });
  });

  it('keeps every unknown piece when they cover exactly the cells the line needs', () => {
    const afterFirstStep = marksWith(PIECE_COUNT, { 9: Mark.REMOVED });

    const step = nextStep(board, afterFirstStep, { maxLevel: 1 });

    // Column 3 needs 4 cells: B (2 tall), H and M.
    expect(step?.lines).toEqual([7]);
    expect(step?.decisions.map(({ piece, value }) => [piece, value])).toEqual([
      [1, Mark.KEPT],
      [7, Mark.KEPT],
      [12, Mark.KEPT],
    ]);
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

  it('keeps a whole untouched line whose target equals its cell count', () => {
    const fullRow = singleCellBoard(3, [3, 1, 1], [2, 2, 1]);

    const step = nextStep(fullRow, marksWith(9));

    expect(step?.technique).toBe('line-empty-full');
    expect(step?.decisions.every(({ value }) => value === Mark.KEPT)).toBe(true);
  });

  it('applies line-saturation, not line-empty-full, to a line with a decided piece', () => {
    const result = solveLogically(board, { maxLevel: 1, startMarks: keptC });

    expect(result.steps.map((step) => step.technique)).toEqual(
      Array.from({ length: LEVEL_1_STEPS_FROM_KEPT_C }, () => 'line-saturation'),
    );
    expect(result.steps[2]?.detail).toEqual({
      target: 3,
      kept: 3,
      need: 0,
      cap: 2,
      weights: [1, 1],
    });
  });

  it('returns contradiction for start marks that break a target', () => {
    expect(solveLogically(board, { startMarks: removedABC }).status).toBe('contradiction');
  });

  it('returns contradiction when no subset of a line covers exactly its target', () => {
    // A A A
    // B C D
    // E F G   Row 1 needs 2 cells, but its only piece covers 3.
    const tiling = tilingFromCells(3, [0, 0, 0, 1, 2, 3, 4, 5, 6]);
    if (!tiling.ok) {
      throw new Error('bad test tiling');
    }
    const wideRow = buildBoard({
      size: 3,
      pieces: tiling.value,
      rowTargets: [2, 0, 0],
      colTargets: [1, 1, 0],
    });

    expect(solveLogically(wideRow)).toMatchObject({ status: 'contradiction', steps: [] });
  });

  it('returns stuck when the step limit is reached', () => {
    const result = solveLogically(board, { maxLevel: 1, startMarks: keptC, stepLimit: 2 });

    expect(result.status).toBe('stuck');
    expect(result.steps).toHaveLength(2);
  });

  it('reports solved when the puzzle is finished in exactly the step limit', () => {
    const result = solveLogically(board, {
      maxLevel: 1,
      startMarks: keptC,
      stepLimit: LEVEL_1_STEPS_FROM_KEPT_C,
    });

    expect(result.status).toBe('solved');
    expect(result.steps).toHaveLength(LEVEL_1_STEPS_FROM_KEPT_C);
  });

  it('only uses the techniques in the enabled list', () => {
    const result = solveLogically(board, { startMarks: keptC, enabled: ['line-empty-full'] });

    expect(result.status).toBe('stuck');
    expect(result.steps).toEqual([]);
  });

  it('does not change the start marks it is given', () => {
    const start = [...keptC];

    solveLogically(board, { maxLevel: 1, startMarks: start });

    expect(start).toEqual(keptC);
  });

  it('is deterministic', () => {
    const options = { maxLevel: 1, startMarks: keptC };

    expect(solveLogically(board, options)).toEqual(solveLogically(board, options));
  });
});

describe('nextStep', () => {
  it('returns the first step solveLogically would take', () => {
    const options = { maxLevel: 1, startMarks: keptC };

    expect(nextStep(board, keptC, options)).toEqual(solveLogically(board, options).steps[0]);
  });

  it('returns null when stuck', () => {
    const stuck = solveLogically(board, { maxLevel: 1 }).marks;

    expect(nextStep(board, stuck, { maxLevel: 1 })).toBeNull();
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
