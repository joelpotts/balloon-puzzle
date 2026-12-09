import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { buildBoard, tilingFromCells, validatePuzzle } from '../src/index.js';
import type { Board, Piece, Puzzle } from '../src/index.js';
import { example5 } from './fixtures/example5.js';

/** A 3×3 puzzle with the given pieces and all-zero targets. */
function puzzleOf(pieces: Piece[], overrides: Partial<Puzzle> = {}): Puzzle {
  return { size: 3, pieces, rowTargets: [0, 0, 0], colTargets: [0, 0, 0], ...overrides };
}

function piece(id: number, row: number, col: number, width: number, height: number): Piece {
  return { id, row, col, width, height };
}

/** Three full-width rows: a valid 3×3 tiling to break in different ways. */
function threeRows(): Piece[] {
  return [piece(0, 0, 0, 3, 1), piece(1, 1, 0, 3, 1), piece(2, 2, 0, 3, 1)];
}

function errorOf(input: unknown): { code: string; path?: string } {
  const result = validatePuzzle(input);
  if (result.ok) {
    throw new Error('expected validation to fail');
  }
  return result.error;
}

describe('validatePuzzle', () => {
  it('accepts the PLAN §3.3 example', () => {
    const result = validatePuzzle(example5);

    expect(result.ok).toBe(true);
  });

  it.each([
    ['null', null],
    ['an array', []],
    ['a string', 'puzzle'],
    ['a non-integer size', { ...example5, size: 5.5 }],
    ['pieces that are not an array', { ...example5, pieces: 'x' }],
    ['a piece that is not an object', { ...example5, pieces: [1] }],
    ['a piece with a missing field', { ...example5, pieces: [{ id: 0, row: 0, col: 0 }] }],
    ['a non-integer piece field', { ...example5, pieces: [{ ...example5.pieces[0], row: 0.5 }] }],
    ['targets that are not an array', { ...example5, rowTargets: 'x' }],
    ['a non-integer target', { ...example5, colTargets: [2, 1, 1, 1, 0.5] }],
  ])('rejects %s with BAD_SHAPE', (_name, input) => {
    expect(errorOf(input).code).toBe('BAD_SHAPE');
  });

  it.each([2, 16])('rejects size %i with BAD_SIZE', (size) => {
    expect(errorOf({ ...example5, size }).code).toBe('BAD_SIZE');
  });

  it('rejects a piece sticking out of the grid with PIECE_OUT_OF_BOUNDS', () => {
    const pieces = [piece(0, 0, 0, 3, 1), piece(1, 1, 0, 3, 1), piece(2, 2, 1, 3, 1)];

    expect(errorOf(puzzleOf(pieces))).toEqual({
      code: 'PIECE_OUT_OF_BOUNDS',
      message: expect.any(String) as string,
      path: 'pieces[2]',
    });
  });

  it('rejects a negative origin with PIECE_OUT_OF_BOUNDS', () => {
    const pieces = [piece(0, -1, 0, 1, 1)];

    expect(errorOf(puzzleOf(pieces)).code).toBe('PIECE_OUT_OF_BOUNDS');
  });

  it.each([
    ['too wide', piece(0, 0, 0, 5, 1)],
    ['too tall', piece(0, 0, 0, 1, 5)],
    ['zero wide', piece(0, 0, 0, 0, 1)],
  ])('rejects a piece that is %s with PIECE_TOO_LARGE', (_name, badPiece) => {
    const result = errorOf({ ...example5, size: 15, pieces: [badPiece] });

    expect(result).toMatchObject({ code: 'PIECE_TOO_LARGE', path: 'pieces[0]' });
  });

  it('rejects overlapping pieces with OVERLAP at the later piece', () => {
    const pieces = [piece(0, 0, 0, 3, 1), piece(1, 0, 1, 2, 2), piece(2, 2, 0, 3, 1)];

    expect(errorOf(puzzleOf(pieces))).toMatchObject({ code: 'OVERLAP', path: 'pieces[1]' });
  });

  it('rejects an uncovered cell with GAP', () => {
    const pieces = [piece(0, 0, 0, 3, 1), piece(1, 2, 0, 3, 1)];

    expect(errorOf(puzzleOf(pieces)).code).toBe('GAP');
  });

  it('rejects pieces in the wrong order with NOT_CANONICAL', () => {
    const pieces = [piece(0, 1, 0, 3, 1), piece(1, 0, 0, 3, 1), piece(2, 2, 0, 3, 1)];

    expect(errorOf(puzzleOf(pieces))).toMatchObject({ code: 'NOT_CANONICAL', path: 'pieces[1]' });
  });

  it('rejects an id that differs from the index with NOT_CANONICAL', () => {
    const pieces = threeRows().map((item) => (item.id === 1 ? { ...item, id: 7 } : item));

    expect(errorOf(puzzleOf(pieces))).toMatchObject({ code: 'NOT_CANONICAL', path: 'pieces[1]' });
  });

  it.each([
    ['too few row targets', { rowTargets: [0, 0] }],
    ['too many column targets', { colTargets: [0, 0, 0, 0] }],
    ['a negative target', { rowTargets: [0, -1, 0] }],
    ['a target above the size', { colTargets: [0, 4, 0] }],
  ])('rejects %s with BAD_TARGETS', (_name, overrides) => {
    expect(errorOf(puzzleOf(threeRows(), overrides)).code).toBe('BAD_TARGETS');
  });

  it('rejects more than 225 pieces with TOO_MANY_PIECES', () => {
    const pieces = Array.from({ length: 226 }, (_, id) => piece(id, 0, 0, 1, 1));

    expect(errorOf({ ...example5, size: 15, pieces }).code).toBe('TOO_MANY_PIECES');
  });
});

describe('buildBoard', () => {
  const board = buildBoard(example5);

  it('lists rows then columns as lines', () => {
    expect(board.lines).toHaveLength(10);
    expect(board.lines[0]).toEqual({ axis: 'row', index: 0 });
    expect(board.lines[4]).toEqual({ axis: 'row', index: 4 });
    expect(board.lines[5]).toEqual({ axis: 'col', index: 0 });
    expect(board.lines[9]).toEqual({ axis: 'col', index: 4 });
  });

  it('lists the pieces touching a line in ascending order', () => {
    expect(board.linePieces[3]).toEqual([3, 7, 8]);
    expect(board.linePieces[4]).toEqual([7, 8, 9]);
  });

  it('lists the lines touched by a piece in ascending order', () => {
    expect(board.pieceLines[8]).toEqual([3, 4, 6, 7, 8]);
    expect(board.pieceLines[0]).toEqual([0, 5, 6]);
  });

  it('maps each cell to the piece covering it', () => {
    expect(board.cellPiece).toEqual([
      ...[0, 0, 1, 2, 2],
      ...[3, 4, 1, 2, 2],
      ...[3, 5, 5, 6, 7],
      ...[3, 8, 8, 8, 7],
      ...[9, 8, 8, 8, 7],
    ]);
  });

  it('keeps the puzzle it was built from', () => {
    expect(board.puzzle).toBe(example5);
  });

  it('throws on an invalid puzzle', () => {
    expect(() => buildBoard(puzzleOf([piece(0, 0, 0, 3, 1)]))).toThrow(/buildBoard.*GAP/);
  });
});

describe('tilingFromCells', () => {
  it('renumbers labels into canonical pieces', () => {
    const result = tilingFromCells(3, [7, 7, 2, 4, 5, 2, 4, 6, 6]);

    expect(result).toEqual({
      ok: true,
      value: [
        piece(0, 0, 0, 2, 1),
        piece(1, 0, 2, 1, 2),
        piece(2, 1, 0, 1, 2),
        piece(3, 1, 1, 1, 1),
        piece(4, 2, 1, 2, 1),
      ],
    });
  });

  it('reproduces the example5 pieces from their cell labels', () => {
    const result = tilingFromCells(5, board5Cells());

    expect(result).toEqual({ ok: true, value: example5.pieces });
  });

  it('rejects a label that is not a solid rectangle with NOT_RECTANGLE', () => {
    const result = tilingFromCells(3, [0, 0, 1, 0, 2, 1, 3, 3, 3]);

    expect(result).toMatchObject({ ok: false, error: { code: 'NOT_RECTANGLE' } });
  });

  it('rejects a wrong number of labels with BAD_SHAPE', () => {
    expect(tilingFromCells(3, [0, 1])).toMatchObject({ ok: false, error: { code: 'BAD_SHAPE' } });
  });

  it('rejects a size outside 3..15 with BAD_SIZE', () => {
    expect(tilingFromCells(2, [0, 0, 0, 0])).toMatchObject({
      ok: false,
      error: { code: 'BAD_SIZE' },
    });
  });

  it('rejects a piece wider than 4 with PIECE_TOO_LARGE', () => {
    const labels = Array.from({ length: 25 }, (_, cell) => (cell < 5 ? 0 : cell));

    expect(tilingFromCells(5, labels)).toMatchObject({
      ok: false,
      error: { code: 'PIECE_TOO_LARGE' },
    });
  });
});

/** Row-major piece labels of example5, derived from the PLAN §3.3 ASCII picture. */
function board5Cells(): number[] {
  return [
    ...[0, 0, 1, 2, 2],
    ...[3, 4, 1, 2, 2],
    ...[3, 5, 5, 6, 7],
    ...[3, 8, 8, 8, 7],
    ...[9, 8, 8, 8, 7],
  ];
}

const MAX_SIDE = 4;

/**
 * Splits a region into rectangles with sides of at most 4 cells, using `choices` as the
 * source of randomness. Returns one rectangle per entry.
 */
function splitRegion(
  region: { row: number; col: number; width: number; height: number },
  choices: () => number,
): { row: number; col: number; width: number; height: number }[] {
  const { row, col, width, height } = region;
  const mustSplit = width > MAX_SIDE || height > MAX_SIDE;
  const canSplit = width > 1 || height > 1;
  if (!canSplit || (!mustSplit && choices() % 3 === 0)) {
    return [region];
  }
  const splitVertically = width > 1 && (height === 1 || choices() % 2 === 0);
  if (splitVertically) {
    const left = 1 + (choices() % (width - 1));
    return [
      ...splitRegion({ row, col, width: left, height }, choices),
      ...splitRegion({ row, col: col + left, width: width - left, height }, choices),
    ];
  }
  const top = 1 + (choices() % (height - 1));
  return [
    ...splitRegion({ row, col, width, height: top }, choices),
    ...splitRegion({ row: row + top, col, width, height: height - top }, choices),
  ];
}

function randomBoard(size: number, randomInts: number[]): Board {
  let next = 0;
  const choices = (): number => randomInts[next++ % randomInts.length] ?? 0;
  const rectangles = splitRegion({ row: 0, col: 0, width: size, height: size }, choices);
  const labels: number[] = new Array<number>(size * size).fill(0);
  for (const [label, { row, col, width, height }] of rectangles.entries()) {
    for (let r = row; r < row + height; r++) {
      for (let c = col; c < col + width; c++) {
        labels[r * size + c] = label;
      }
    }
  }
  const tiling = tilingFromCells(size, labels);
  if (!tiling.ok) {
    throw new Error(`test generator produced an invalid tiling: ${tiling.error.code}`);
  }
  const zeros = new Array<number>(size).fill(0);
  return buildBoard({ size, pieces: tiling.value, rowTargets: zeros, colTargets: [...zeros] });
}

describe('structural facts (PLAN §2) on random tilings', () => {
  const randomBoards = fc
    .tuple(
      fc.integer({ min: 3, max: 15 }),
      fc.array(fc.nat(1000), { minLength: 1, maxLength: 200 }),
    )
    .map(([size, randomInts]) => randomBoard(size, randomInts));

  it('lets a row and a column share at most the piece at their intersection', () => {
    fc.assert(
      fc.property(randomBoards, (board) => {
        const { size } = board.puzzle;
        for (let row = 0; row < size; row++) {
          for (let col = 0; col < size; col++) {
            const rowPieces = board.linePieces[row] ?? [];
            const colPieces = board.linePieces[size + col] ?? [];
            const shared = rowPieces.filter((id) => colPieces.includes(id));
            expect(shared).toEqual([board.cellPiece[row * size + col]]);
          }
        }
      }),
      { seed: 42, numRuns: 200 },
    );
  });

  it('never gives two pieces the same set of lines', () => {
    fc.assert(
      fc.property(randomBoards, (board) => {
        const lineSets = board.pieceLines.map((lineIds) => lineIds.join(','));

        expect(new Set(lineSets).size).toBe(lineSets.length);
      }),
      { seed: 42, numRuns: 200 },
    );
  });

  it('keeps linePieces and pieceLines consistent with each other', () => {
    fc.assert(
      fc.property(randomBoards, (board) => {
        for (const [lineId, pieceIds] of board.linePieces.entries()) {
          for (const pieceId of pieceIds) {
            expect(board.pieceLines[pieceId]).toContain(lineId);
          }
        }
      }),
      { seed: 42, numRuns: 100 },
    );
  });
});
