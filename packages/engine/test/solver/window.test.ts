import { describe, expect, it } from 'vitest';

import { Mark, buildBoard, tilingFromCells } from '../../src/index.js';
import type { Marks } from '../../src/index.js';
import { createContext } from '../../src/solver/logical.js';
import { analyseWindow, windowStats } from '../../src/solver/window.js';
import { example5 } from '../fixtures/example5.js';
import { singleCellBoard } from '../helpers/singleCellBoard.js';

const board = buildBoard(example5);
const allUnknown: Marks = example5.pieces.map(() => Mark.UNKNOWN);
/** example5 after the first three saturation steps of PLAN.md §4: J and G out, B, H and M kept. */
const afterThreeSteps: Marks = example5.pieces.map((piece) => {
  if ([1, 7, 12].includes(piece.id)) {
    return Mark.KEPT;
  }
  return [6, 9].includes(piece.id) ? Mark.REMOVED : Mark.UNKNOWN;
});

describe('analyseWindow', () => {
  it('decides every pinned group of rows 2 and 3 of example5 in ascending piece order', () => {
    const ctx = createContext(board, afterThreeSteps);

    const window = analyseWindow(ctx, [1, 2]);

    expect(window?.decisions).toEqual([
      { piece: 2, value: Mark.KEPT },
      { piece: 8, value: Mark.REMOVED },
    ]);
  });

  it('describes groups in ascending signature order', () => {
    const ctx = createContext(board, afterThreeSteps);

    const window = analyseWindow(ctx, [1, 2]);

    // Weight vectors: row 2 only {C}, row 3 only {I}, one cell in both {E, F}.
    expect(window?.detail).toEqual({
      needs: [2, 1],
      groupSizes: [1, 1, 2],
      groupPieces: [2, 8, 4, 5],
      groupLines: [1, 2, 1, 2],
      groupLineCounts: [1, 1, 2],
      groupWeights: [1, 1, 1, 1],
      groupMin: [1, 0, 1],
      groupMax: [1, 0, 1],
    });
  });

  it('groups pieces by their cells in the line, not just by the lines they touch', () => {
    const ctx = createContext(board, allUnknown);

    // Column 3 needs 4 cells from H, J, M (1 each) and B (2): every way to make 4 uses B.
    const window = analyseWindow(ctx, [7]);

    expect(window?.decisions).toEqual([{ piece: 1, value: Mark.KEPT }]);
    expect(window?.detail).toMatchObject({
      groupPieces: [7, 9, 12, 1],
      groupWeights: [1, 2],
      groupMin: [2, 1],
      groupMax: [2, 1],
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

    // Row 1 needs 3 cells: A + C + D or B + one of them.
    expect(analyseWindow(ctx, [0])?.decisions).toEqual([]);
  });

  it('returns null when no count vector is feasible', () => {
    // Row 1 needs 2 cells, but its only piece covers 3.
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
    const ctx = createContext(wideRow, new Array<Mark>(7).fill(Mark.UNKNOWN));

    expect(analyseWindow(ctx, [0])).toBeNull();
  });

  it('skips and counts a window with more than 100,000 count vectors', () => {
    // Real boards (N ≤ 15) stay far below the cap, so hand-build a context: three lines with
    // 50 unknown pieces each and nothing shared gives 51^3 vectors.
    const piecesPerLine = 50;
    const unknown = [0, 1, 2].map((line) =>
      Array.from({ length: piecesPerLine }, (_, index) => line * piecesPerLine + index),
    );
    const unknownWeights = unknown.map((pieces) => pieces.map(() => 1));
    const ctx = { ...createContext(board, allUnknown), need: [1, 1, 1], unknown, unknownWeights };
    const skippedBefore = windowStats.skipped;

    const window = analyseWindow(ctx, [0, 1, 2]);

    expect(window).toBeNull();
    expect(windowStats.skipped).toBe(skippedBefore + 1);
  });
});
