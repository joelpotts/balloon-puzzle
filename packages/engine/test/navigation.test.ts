import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { buildBoard, neighbourPiece, tilingFromCells } from '../src/index.js';
import type { Board, Cell, NeighbourDirection } from '../src/index.js';
import { example5 as example5Puzzle } from './fixtures/example5.js';

const SIZE_12 = 12;
/** Horizontal bands of a 12×12 board: each band's height and the widths of its pieces. */
const BANDS = [
  { height: 3, widths: [4, 4, 4] },
  { height: 1, widths: [4, 4, 4] },
  { height: 2, widths: [1, 3, 4, 4] },
  { height: 4, widths: [2, 2, 4, 4] },
  { height: 2, widths: [4, 4, 4] },
];

const example5 = buildBoard(example5Puzzle);

function pieceAt(board: Board, cell: Cell): number {
  const pieceId = board.cellPiece[cell.row * board.puzzle.size + cell.col];
  if (pieceId === undefined) {
    throw new Error('cell outside the board');
  }
  return pieceId;
}

/** A 12×12 board of large rectangles, built from `BANDS`. */
function largePieceBoard(): Board {
  const labels: number[] = [];
  let nextLabel = 0;
  for (const band of BANDS) {
    const firstLabel = nextLabel;
    const bandRow = band.widths.flatMap((width, index) =>
      Array.from({ length: width }, () => firstLabel + index),
    );
    nextLabel += band.widths.length;
    for (let row = 0; row < band.height; row++) {
      labels.push(...bandRow);
    }
  }
  const tiling = tilingFromCells(SIZE_12, labels);
  if (!tiling.ok) {
    throw new Error(tiling.error.message);
  }
  const zeros = Array.from({ length: SIZE_12 }, () => 0);
  return buildBoard({ size: SIZE_12, pieces: tiling.value, rowTargets: zeros, colTargets: zeros });
}

function step(board: Board, cell: Cell, direction: NeighbourDirection): Cell {
  return neighbourPiece(board, cell, direction)?.cell ?? cell;
}

describe('neighbourPiece on the 5×5 example', () => {
  it('moves right from a wide piece to the piece beside it', () => {
    // B covers columns 2–3 of row 1; C is next.
    const target = neighbourPiece(example5, { row: 0, col: 1 }, 'right');

    expect(target?.pieceId).toBe(pieceAt(example5, { row: 0, col: 3 }));
    expect(target?.cell).toEqual({ row: 0, col: 3 });
  });

  it('does nothing at the grid edge', () => {
    expect(neighbourPiece(example5, { row: 0, col: 0 }, 'left')).toBeNull();
    expect(neighbourPiece(example5, { row: 0, col: 0 }, 'up')).toBeNull();
    expect(neighbourPiece(example5, { row: 4, col: 4 }, 'right')).toBeNull();
    expect(neighbourPiece(example5, { row: 4, col: 4 }, 'down')).toBeNull();
  });

  it('moves down to the piece under the starting column', () => {
    const target = neighbourPiece(example5, { row: 0, col: 0 }, 'down');

    expect(target?.pieceId).toBe(pieceAt(example5, { row: 1, col: 0 }));
  });

  it('rowStart and rowEnd jump to the ends of the starting row', () => {
    const home = neighbourPiece(example5, { row: 2, col: 2 }, 'rowStart');
    const end = neighbourPiece(example5, { row: 2, col: 2 }, 'rowEnd');

    expect(home?.pieceId).toBe(pieceAt(example5, { row: 2, col: 0 }));
    expect(end?.pieceId).toBe(pieceAt(example5, { row: 2, col: 4 }));
  });

  it('colStart and colEnd jump to the ends of the starting column', () => {
    const up = neighbourPiece(example5, { row: 2, col: 2 }, 'colStart');
    const down = neighbourPiece(example5, { row: 2, col: 2 }, 'colEnd');

    expect(up?.pieceId).toBe(pieceAt(example5, { row: 0, col: 2 }));
    expect(down?.pieceId).toBe(pieceAt(example5, { row: 4, col: 2 }));
  });

  it('does nothing when rowStart is asked in the first piece of the row', () => {
    // J covers columns 1–3 of row 4.
    expect(neighbourPiece(example5, { row: 3, col: 1 }, 'rowStart')).toBeNull();
  });
});

describe('neighbourPiece on a 12×12 with large pieces', () => {
  const board = largePieceBoard();

  it('keeps the starting row while passing through a wide piece', () => {
    const target = neighbourPiece(board, { row: 2, col: 1 }, 'right');

    expect(target?.cell).toEqual({ row: 2, col: 4 });
  });

  it('leaves a tall piece from the starting column', () => {
    const target = neighbourPiece(board, { row: 5, col: 7 }, 'up');

    expect(target?.cell).toEqual({ row: 3, col: 7 });
  });

  it('rowStart and rowEnd jump from a large piece to the ends of the row', () => {
    const home = neighbourPiece(board, { row: 3, col: 6 }, 'rowStart');
    const end = neighbourPiece(board, { row: 3, col: 6 }, 'rowEnd');

    expect(home?.pieceId).toBe(pieceAt(board, { row: 3, col: 0 }));
    expect(end?.pieceId).toBe(pieceAt(board, { row: 3, col: 11 }));
  });

  it('returns to the same piece after moving there and back, from every cell', () => {
    const pairs: [NeighbourDirection, NeighbourDirection][] = [
      ['right', 'left'],
      ['left', 'right'],
      ['down', 'up'],
      ['up', 'down'],
    ];
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: SIZE_12 - 1 }),
        fc.integer({ min: 0, max: SIZE_12 - 1 }),
        fc.constantFrom(...pairs),
        (row, col, [there, back]) => {
          const start = { row, col };
          const outward = neighbourPiece(board, start, there);
          if (outward === null) {
            return true;
          }
          return neighbourPiece(board, outward.cell, back)?.pieceId === pieceAt(board, start);
        },
      ),
      { seed: 26, numRuns: 300 },
    );
  });

  it('never leaves the grid however the cell is moved', () => {
    const keys: NeighbourDirection[] = ['left', 'right', 'up', 'down', 'rowStart', 'colEnd'];
    fc.assert(
      fc.property(fc.array(fc.constantFrom(...keys), { maxLength: 40 }), (path) => {
        const end = path.reduce((cell, key) => step(board, cell, key), { row: 5, col: 5 });
        return end.row >= 0 && end.row < SIZE_12 && end.col >= 0 && end.col < SIZE_12;
      }),
      { seed: 26, numRuns: 100 },
    );
  });
});
