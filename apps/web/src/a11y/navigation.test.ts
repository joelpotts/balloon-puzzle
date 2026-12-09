import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { buildBoard, tilingFromCells } from '@game/engine';
import type { Board } from '@game/engine';

import { EXAMPLE5_CODE, boardFromCode } from '../components/board/testHelpers';
import { nextFocusPiece, pieceAt } from './navigation';
import type { Cursor, FocusDirection } from './navigation';

const SIZE_12 = 12;
/** Horizontal bands of a 12×12 board: each band's height and the widths of its pieces. */
const BANDS = [
  { height: 3, widths: [4, 4, 4] },
  { height: 1, widths: [4, 4, 4] },
  { height: 2, widths: [1, 3, 4, 4] },
  { height: 4, widths: [2, 2, 4, 4] },
  { height: 2, widths: [4, 4, 4] },
];

const example5 = boardFromCode(EXAMPLE5_CODE);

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

function step(board: Board, cursor: Cursor, direction: FocusDirection): Cursor {
  return nextFocusPiece(board, cursor, direction)?.cursor ?? cursor;
}

describe('nextFocusPiece on the 5×5 example', () => {
  it('moves right from a wide piece to the piece beside it', () => {
    // B covers columns 2–3 of row 1; C is next.
    const target = nextFocusPiece(example5, { row: 0, col: 1 }, 'right');

    expect(target?.pieceId).toBe(pieceAt(example5, { row: 0, col: 3 }));
    expect(target?.cursor).toEqual({ row: 0, col: 3 });
  });

  it('does nothing at the grid edge', () => {
    expect(nextFocusPiece(example5, { row: 0, col: 0 }, 'left')).toBeNull();
    expect(nextFocusPiece(example5, { row: 0, col: 0 }, 'up')).toBeNull();
    expect(nextFocusPiece(example5, { row: 4, col: 4 }, 'right')).toBeNull();
    expect(nextFocusPiece(example5, { row: 4, col: 4 }, 'down')).toBeNull();
  });

  it('moves down to the piece under the cursor column', () => {
    const target = nextFocusPiece(example5, { row: 0, col: 0 }, 'down');

    expect(target?.pieceId).toBe(pieceAt(example5, { row: 1, col: 0 }));
  });

  it('Home and End jump to the ends of the cursor row', () => {
    const home = nextFocusPiece(example5, { row: 2, col: 2 }, 'rowStart');
    const end = nextFocusPiece(example5, { row: 2, col: 2 }, 'rowEnd');

    expect(home?.pieceId).toBe(pieceAt(example5, { row: 2, col: 0 }));
    expect(end?.pieceId).toBe(pieceAt(example5, { row: 2, col: 4 }));
  });

  it('PageUp and PageDown jump to the ends of the cursor column', () => {
    const up = nextFocusPiece(example5, { row: 2, col: 2 }, 'colStart');
    const down = nextFocusPiece(example5, { row: 2, col: 2 }, 'colEnd');

    expect(up?.pieceId).toBe(pieceAt(example5, { row: 0, col: 2 }));
    expect(down?.pieceId).toBe(pieceAt(example5, { row: 4, col: 2 }));
  });

  it('does nothing when Home is pressed in the first piece of the row', () => {
    // J covers columns 1–3 of row 4.
    expect(nextFocusPiece(example5, { row: 3, col: 1 }, 'rowStart')).toBeNull();
  });
});

describe('nextFocusPiece on a 12×12 with large pieces', () => {
  const board = largePieceBoard();

  it('keeps the cursor row while passing through a wide piece', () => {
    const target = nextFocusPiece(board, { row: 2, col: 1 }, 'right');

    expect(target?.cursor).toEqual({ row: 2, col: 4 });
  });

  it('leaves a tall piece from the cursor column', () => {
    const target = nextFocusPiece(board, { row: 5, col: 7 }, 'up');

    expect(target?.cursor).toEqual({ row: 3, col: 7 });
  });

  it('Home and End jump from a large piece to the ends of the row', () => {
    const home = nextFocusPiece(board, { row: 3, col: 6 }, 'rowStart');
    const end = nextFocusPiece(board, { row: 3, col: 6 }, 'rowEnd');

    expect(home?.pieceId).toBe(pieceAt(board, { row: 3, col: 0 }));
    expect(end?.pieceId).toBe(pieceAt(board, { row: 3, col: 11 }));
  });

  it('returns to the same piece after moving there and back, from every cell', () => {
    const pairs: [FocusDirection, FocusDirection][] = [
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
          const outward = nextFocusPiece(board, start, there);
          if (outward === null) {
            return true;
          }
          return nextFocusPiece(board, outward.cursor, back)?.pieceId === pieceAt(board, start);
        },
      ),
      { seed: 26, numRuns: 300 },
    );
  });

  it('never leaves the grid however the cursor is moved', () => {
    const keys: FocusDirection[] = ['left', 'right', 'up', 'down', 'rowStart', 'colEnd'];
    fc.assert(
      fc.property(fc.array(fc.constantFrom(...keys), { maxLength: 40 }), (path) => {
        const end = path.reduce((cursor, key) => step(board, cursor, key), { row: 5, col: 5 });
        return end.row >= 0 && end.row < SIZE_12 && end.col >= 0 && end.col < SIZE_12;
      }),
      { seed: 26, numRuns: 100 },
    );
  });
});
