/// <reference types="node" />
// The engine test tsconfig has no Node types; this file needs them only for the opt-in bench.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  Mark,
  buildBoard,
  computeTargets,
  evaluate,
  findMistakes,
  isSolved,
  tilingFromCells,
} from '../src/index.js';
import type { Board, LineRef, Marks, Piece, Solution } from '../src/index.js';
import { example5, example5Solution } from './fixtures/example5.js';

const example5Board = buildBoard(example5);
const EXAMPLE5_PIECE_COUNT = example5.pieces.length;
const markValues = fc.constantFrom(Mark.UNKNOWN, Mark.REMOVED, Mark.KEPT);
const solutionValues = fc.boolean();

/** Marks for `pieceCount` pieces: `UNKNOWN` unless overridden. */
function marksWith(pieceCount: number, overrides: Record<number, Mark> = {}): Marks {
  return Array.from({ length: pieceCount }, (_, pieceId) => overrides[pieceId] ?? Mark.UNKNOWN);
}

/** Marks that keep exactly the pieces the solution keeps, and remove the rest. */
function solutionMarks(solution: Solution): Marks {
  return solution.map((isKept) => (isKept ? Mark.KEPT : Mark.REMOVED));
}

/** Only the listed pieces stand (`UNKNOWN`); every other piece is `REMOVED`. */
function standingOnly(pieceCount: number, standingIds: readonly number[]): Marks {
  return Array.from({ length: pieceCount }, (_, pieceId) =>
    standingIds.includes(pieceId) ? Mark.UNKNOWN : Mark.REMOVED,
  );
}

/** Builds a board from a row-major grid of piece labels, with all-zero targets. */
function boardFromLabels(size: number, labels: number[]): Board {
  const tiling = tilingFromCells(size, labels);
  if (!tiling.ok) {
    throw new Error(`boardFromLabels: ${tiling.error.message}`);
  }
  return buildBoard({
    size,
    pieces: tiling.value,
    rowTargets: Array.from({ length: size }, () => 0),
    colTargets: Array.from({ length: size }, () => 0),
  });
}

/** Independent check of PLAN.md §2 fact 1, straight from the piece geometry. */
function touchesLine(piece: Piece, line: LineRef): boolean {
  if (line.axis === 'row') {
    return piece.row <= line.index && line.index < piece.row + piece.height;
  }
  return piece.col <= line.index && line.index < piece.col + piece.width;
}

/** Cells of a piece in a line it touches: its width in a row, its height in a column. */
function weightIn(piece: Piece, line: LineRef): number {
  return line.axis === 'row' ? piece.width : piece.height;
}

/** Recount of the standing cells on a line, without using the board's indices. */
function geometricStanding(pieces: readonly Piece[], marks: Marks, line: LineRef): number {
  return pieces
    .filter((piece) => touchesLine(piece, line) && marks[piece.id] !== Mark.REMOVED)
    .reduce((cells, piece) => cells + weightIn(piece, line), 0);
}

describe('computeTargets', () => {
  it('derives the PLAN §3.3 clues from the example solution', () => {
    const targets = computeTargets(example5Board, example5Solution);

    expect(targets).toEqual({ rows: [3, 4, 2, 1, 4], cols: [2, 3, 4, 3, 2] });
  });

  it('counts a kept 3-wide piece as 3 in its row and 1 in each of its columns', () => {
    const board = boardFromLabels(3, [0, 0, 0, 1, 2, 3, 4, 5, 6]);
    const keepOnlyFirst = [true, false, false, false, false, false, false];

    const targets = computeTargets(board, keepOnlyFirst);

    expect(targets).toEqual({ rows: [3, 0, 0], cols: [1, 1, 1] });
  });

  it('counts a kept 2×2 as 2 in each of its 2 rows and 2 columns', () => {
    const board = boardFromLabels(3, [0, 0, 1, 0, 0, 2, 3, 4, 5]);
    const keepOnlyFirst = [true, false, false, false, false, false];

    const targets = computeTargets(board, keepOnlyFirst);

    expect(targets).toEqual({ rows: [2, 2, 0], cols: [2, 2, 0] });
  });

  it('gives row and column totals that both equal the kept cells', () => {
    const { rows, cols } = computeTargets(example5Board, example5Solution);
    const keptCells = example5.pieces
      .filter((piece) => example5Solution[piece.id])
      .reduce((cells, piece) => cells + piece.width * piece.height, 0);

    const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);

    expect([sum(rows), sum(cols)]).toEqual([keptCells, keptCells]);
  });
});

describe('evaluate', () => {
  it('counts a standing 3-wide piece as 3 in its row and 1 in each of its columns', () => {
    const board = boardFromLabels(3, [0, 0, 0, 1, 2, 3, 4, 5, 6]);
    const marks = standingOnly(7, [0]);

    const standing = evaluate(board, marks).lines.map((lineEval) => lineEval.standing);

    expect(standing).toEqual([3, 0, 0, 1, 1, 1]);
  });

  it('counts a standing 2×2 as 2 in each of its 2 rows and 2 columns', () => {
    const board = boardFromLabels(3, [0, 0, 1, 0, 0, 2, 3, 4, 5]);
    const marks = standingOnly(6, [0]);

    const standing = evaluate(board, marks).lines.map((lineEval) => lineEval.standing);

    expect(standing).toEqual([2, 2, 0, 2, 2, 0]);
  });

  it('lists rows first and then columns, in line-id order', () => {
    const lines = evaluate(example5Board, marksWith(EXAMPLE5_PIECE_COUNT)).lines;

    expect(lines.map((lineEval) => lineEval.line)).toEqual([
      ...[0, 1, 2, 3, 4].map((index) => ({ axis: 'row', index })),
      ...[0, 1, 2, 3, 4].map((index) => ({ axis: 'col', index })),
    ]);
  });

  it.each([
    // Row 0 of example5 holds A, B, C and D (ids 0..3) covering 1, 2, 1 and 1 cells; target 3.
    {
      name: 'under: fewer standing cells than the target',
      overrides: { 0: Mark.REMOVED, 1: Mark.REMOVED },
      expected: { standing: 2, status: 'under', broken: true },
    },
    {
      name: 'exact: standing cells equal the target',
      overrides: { 0: Mark.REMOVED, 3: Mark.REMOVED },
      expected: { standing: 3, status: 'exact', broken: false },
    },
    {
      name: 'over: more standing cells than the target',
      overrides: {},
      expected: { standing: 5, status: 'over', broken: false },
    },
    {
      name: 'broken: more kept cells than the target',
      overrides: { 0: Mark.KEPT, 1: Mark.KEPT, 2: Mark.KEPT },
      expected: { standing: 5, status: 'over', broken: true },
    },
  ])('reports $name for row 0', ({ overrides, expected }) => {
    const marks = marksWith(EXAMPLE5_PIECE_COUNT, overrides);

    const row0 = evaluate(example5Board, marks).lines[0];

    expect(row0).toMatchObject({ target: 3, ...expected });
  });

  it('reports kept and unknown cells that add up to the standing cells', () => {
    const marks = marksWith(EXAMPLE5_PIECE_COUNT, { 0: Mark.REMOVED, 1: Mark.KEPT });

    const row0 = evaluate(example5Board, marks).lines[0];

    expect(row0).toMatchObject({ kept: 2, unknown: 2, standing: 4 });
  });

  it('is solved for the example solution marks', () => {
    const { solved } = evaluate(example5Board, solutionMarks(example5Solution));

    expect(solved).toBe(true);
  });
});

describe('isSolved', () => {
  it('is true for the example solution marks', () => {
    expect(isSolved(example5Board, solutionMarks(example5Solution))).toBe(true);
  });

  it('is true when every kept piece is left UNKNOWN', () => {
    // OPEN-QUESTION Q2: kept marks are optional for the win (PLAN.md §11).
    const marks = example5Solution.map((isKept) => (isKept ? Mark.UNKNOWN : Mark.REMOVED));

    expect(isSolved(example5Board, marks)).toBe(true);
  });

  it('is false when every piece is UNKNOWN', () => {
    expect(isSolved(example5Board, marksWith(EXAMPLE5_PIECE_COUNT))).toBe(false);
  });

  it.each(example5.pieces.map((piece) => piece.id))(
    'is false when only piece %i is flipped from the solution',
    (pieceId) => {
      const marks = solutionMarks(example5Solution);
      const flipped = marks[pieceId] === Mark.KEPT ? Mark.REMOVED : Mark.KEPT;
      marks[pieceId] = flipped;

      expect(isSolved(example5Board, marks)).toBe(false);
    },
  );
});

describe('findMistakes', () => {
  it('finds nothing in the example solution marks', () => {
    expect(findMistakes(example5Board, solutionMarks(example5Solution), example5Solution)).toEqual(
      [],
    );
  });

  it('lists, in ascending order, removed-but-kept and kept-but-removed pieces', () => {
    const marks = solutionMarks(example5Solution);
    marks[7] = Mark.REMOVED; // the solution keeps piece 7 (H)
    marks[0] = Mark.KEPT; // the solution removes piece 0 (A)

    expect(findMistakes(example5Board, marks, example5Solution)).toEqual([0, 7]);
  });

  it('never reports an UNKNOWN piece, even one the solution keeps', () => {
    const marks = marksWith(EXAMPLE5_PIECE_COUNT);

    expect(findMistakes(example5Board, marks, example5Solution)).toEqual([]);
  });
});

describe('rules properties', () => {
  it('evaluate agrees with a geometric recount of standing cells', () => {
    fc.assert(
      fc.property(
        fc.array(markValues, { minLength: EXAMPLE5_PIECE_COUNT, maxLength: EXAMPLE5_PIECE_COUNT }),
        (marks) => {
          const { lines } = evaluate(example5Board, marks);

          const expected = lines.map(({ line }) => geometricStanding(example5.pieces, marks, line));
          expect(lines.map((lineEval) => lineEval.standing)).toEqual(expected);
        },
      ),
      { seed: 42, numRuns: 200 },
    );
  });

  it('computeTargets agrees with a geometric recount of kept cells', () => {
    fc.assert(
      fc.property(
        fc.array(solutionValues, {
          minLength: EXAMPLE5_PIECE_COUNT,
          maxLength: EXAMPLE5_PIECE_COUNT,
        }),
        (solution) => {
          const { rows, cols } = computeTargets(example5Board, solution);

          const keptOn = (line: LineRef): number =>
            example5.pieces
              .filter((piece) => touchesLine(piece, line) && solution[piece.id])
              .reduce((cells, piece) => cells + weightIn(piece, line), 0);
          const expectedRows = rows.map((_, index) => keptOn({ axis: 'row', index }));
          const expectedCols = cols.map((_, index) => keptOn({ axis: 'col', index }));
          expect({ rows, cols }).toEqual({ rows: expectedRows, cols: expectedCols });
        },
      ),
      { seed: 42, numRuns: 200 },
    );
  });

  it('isSolved holds when any subset of kept pieces is left UNKNOWN', () => {
    fc.assert(
      fc.property(
        fc.array(fc.boolean(), {
          minLength: EXAMPLE5_PIECE_COUNT,
          maxLength: EXAMPLE5_PIECE_COUNT,
        }),
        (unknownMask) => {
          const marks = example5Solution.map((isKept, pieceId) => {
            if (!isKept) {
              return Mark.REMOVED;
            }
            return unknownMask[pieceId] === true ? Mark.UNKNOWN : Mark.KEPT;
          });

          expect(isSolved(example5Board, marks)).toBe(true);
        },
      ),
      { seed: 42, numRuns: 200 },
    );
  });

  it('findMistakes returns ascending ids and never flags an UNKNOWN piece', () => {
    fc.assert(
      fc.property(
        fc.array(markValues, { minLength: EXAMPLE5_PIECE_COUNT, maxLength: EXAMPLE5_PIECE_COUNT }),
        (marks) => {
          const mistakes = findMistakes(example5Board, marks, example5Solution);

          expect(mistakes).toEqual([...mistakes].sort((a, b) => a - b));
          expect(mistakes.every((pieceId) => marks[pieceId] !== Mark.UNKNOWN)).toBe(true);
        },
      ),
      { seed: 42, numRuns: 200 },
    );
  });
});

const BENCH_SIZE = 12;
const BENCH_ITERATIONS = 2000;
const BENCH_BUDGET_MS = 1; // Generous CI bound. The PLAN §3.10 target is 0.2 ms on a laptop.

describe.skipIf(!process.env.BENCH)('bench: evaluate on 12×12', () => {
  it('times evaluate on a 12×12 board of 1×1 pieces', () => {
    const pieces: Piece[] = Array.from({ length: BENCH_SIZE * BENCH_SIZE }, (_, id) => ({
      id,
      row: Math.floor(id / BENCH_SIZE),
      col: id % BENCH_SIZE,
      width: 1,
      height: 1,
    }));
    const zeros = Array.from({ length: BENCH_SIZE }, () => 0);
    const board = buildBoard({ size: BENCH_SIZE, pieces, rowTargets: zeros, colTargets: zeros });
    const marks = marksWith(pieces.length);
    let lineCount = 0;

    const start = performance.now();
    for (let iteration = 0; iteration < BENCH_ITERATIONS; iteration++) {
      lineCount += evaluate(board, marks).lines.length;
    }
    const meanMs = (performance.now() - start) / BENCH_ITERATIONS;

    console.log(`evaluate 12×12: ${meanMs.toFixed(4)} ms per call (target 0.2 ms)`);
    expect(lineCount).toBe(BENCH_ITERATIONS * 2 * BENCH_SIZE);
    expect(meanMs).toBeLessThan(BENCH_BUDGET_MS);
  });
});
