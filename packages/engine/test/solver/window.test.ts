import { describe, expect, it } from 'vitest';

import { Mark, buildBoard } from '../../src/index.js';
import type { Board, Marks, Piece } from '../../src/index.js';
import { createContext } from '../../src/solver/logical.js';
import { analyseWindow, windowStats } from '../../src/solver/window.js';
import { example5 } from '../fixtures/example5.js';

const board = buildBoard(example5);
const allUnknown: Marks = example5.pieces.map(() => Mark.UNKNOWN);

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

describe('analyseWindow', () => {
  it('decides every pinned group of rows 4 and 5 of example5 in ascending piece order', () => {
    const ctx = createContext(board, allUnknown);

    const window = analyseWindow(ctx, [3, 4]);

    expect(window?.decisions).toEqual([
      { piece: 3, value: Mark.KEPT },
      { piece: 9, value: Mark.REMOVED },
    ]);
  });

  it('describes groups in ascending signature order', () => {
    const ctx = createContext(board, allUnknown);

    const window = analyseWindow(ctx, [3, 4]);

    // Signatures: row 4 only {D}, row 5 only {J}, both {H, I}.
    expect(window?.detail).toEqual({
      needs: [2, 1],
      groupSizes: [1, 1, 2],
      groupPieces: [3, 9, 7, 8],
      groupLines: [3, 4, 3, 4],
      groupLineCounts: [1, 1, 2],
      groupMin: [1, 0, 1],
      groupMax: [1, 0, 1],
    });
  });

  it('acts as line saturation for a single line', () => {
    const fullRow = singleCellBoard(3, [3, 1, 1], [2, 2, 1]);
    const ctx = createContext(fullRow, new Array<Mark>(9).fill(Mark.UNKNOWN));

    const window = analyseWindow(ctx, [0]);

    expect(window?.decisions).toEqual([0, 1, 2].map((piece) => ({ piece, value: Mark.KEPT })));
  });

  it('returns no decisions when nothing is pinned', () => {
    const ctx = createContext(board, allUnknown);

    expect(analyseWindow(ctx, [0, 1])?.decisions).toEqual([]);
  });

  it('returns null when no count vector is feasible', () => {
    // Row 1 needs 1 of its three cells, but columns 1 to 3 need none.
    const clash = singleCellBoard(3, [1, 0, 0], [0, 0, 0]);
    const ctx = createContext(clash, new Array<Mark>(9).fill(Mark.UNKNOWN));

    expect(analyseWindow(ctx, [0, 3, 4, 5])).toBeNull();
  });

  it('skips and counts a window with more than 100,000 count vectors', () => {
    // Real boards (N ≤ 15) stay far below the cap, so hand-build a context: three lines with
    // 50 unknown pieces each and nothing shared gives 51^3 vectors.
    const piecesPerLine = 50;
    const unknown = [0, 1, 2].map((line) =>
      Array.from({ length: piecesPerLine }, (_, index) => line * piecesPerLine + index),
    );
    const ctx = { ...createContext(board, allUnknown), need: [1, 1, 1], unknown };
    const skippedBefore = windowStats.skipped;

    const window = analyseWindow(ctx, [0, 1, 2]);

    expect(window).toBeNull();
    expect(windowStats.skipped).toBe(skippedBefore + 1);
  });
});
