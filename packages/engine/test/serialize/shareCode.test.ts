import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { decodeCode, encodeCode } from '../../src/index.js';
import type { Piece, Puzzle } from '../../src/index.js';
import { decodeBase64Url, encodeBase64Url } from '../../src/serialize/base64url.js';
import { crc8 } from '../../src/serialize/crc8.js';
import { example5 } from '../fixtures/example5.js';

const EXAMPLE_CODE = 'AQUFEBEAGACANCFCNDIt';
const EXAMPLE_BYTES = [
  0x01, 0x05, 0x05, 0x10, 0x11, 0x00, 0x18, 0x00, 0x80, 0x34, 0x21, 0x42, 0x34, 0x32, 0x2d,
];
/** Index of the byte holding the first two row targets (rows 1 and 2) in `EXAMPLE_BYTES`. */
const FIRST_TARGET_BYTE = 9;
const EXAMPLE_BODY = EXAMPLE_BYTES.slice(0, -1);
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function errorCodeOf(code: string): string {
  const result = decodeCode(code);
  return result.ok ? 'ok' : result.error.code;
}

/** Wraps raw body bytes (version, size, bitstream) with a correct checksum. */
function codeFromBody(body: number[]): string {
  return encodeBase64Url([...body, crc8(body)]);
}

function replaceChar(text: string, position: number, replacement: string): string {
  return text.slice(0, position) + replacement + text.slice(position + 1);
}

/** Tiles the grid by walking cells row-major and letting `rolls` pick each piece's size. */
function randomPuzzle(size: number, rolls: readonly number[], maxSide: number): Puzzle {
  const taken = new Set<number>();
  const isFree = (r: number, c: number): boolean =>
    r < size && c < size && !taken.has(r * size + c);
  const pieces: Piece[] = [];
  let rollIndex = 0;
  const roll = (limit: number): number => (rolls[rollIndex++ % rolls.length] ?? 0) % limit;

  for (let cell = 0; cell < size * size; cell++) {
    if (taken.has(cell)) {
      continue;
    }
    const row = Math.floor(cell / size);
    const col = cell % size;
    let maxWidth = 1;
    while (maxWidth < maxSide && isFree(row, col + maxWidth)) {
      maxWidth++;
    }
    const width = 1 + roll(maxWidth);
    const rowIsFree = (r: number): boolean =>
      Array.from({ length: width }, (_, i) => isFree(r, col + i)).every(Boolean);
    let maxHeight = 1;
    while (maxHeight < maxSide && rowIsFree(row + maxHeight)) {
      maxHeight++;
    }
    const height = 1 + roll(maxHeight);
    for (let r = row; r < row + height; r++) {
      for (let c = col; c < col + width; c++) {
        taken.add(r * size + c);
      }
    }
    pieces.push({ id: pieces.length, row, col, width, height });
  }
  // Targets come from a random kept set, so rows and columns add up to the same cells.
  const rowTargets = new Array<number>(size).fill(0);
  const colTargets = new Array<number>(size).fill(0);
  for (const piece of pieces.filter(() => roll(2) === 1)) {
    for (let r = piece.row; r < piece.row + piece.height; r++) {
      rowTargets[r]! += piece.width;
    }
    for (let c = piece.col; c < piece.col + piece.width; c++) {
      colTargets[c]! += piece.height;
    }
  }
  return { size, pieces, rowTargets, colTargets };
}

const puzzleArbitrary = fc
  .tuple(
    fc.integer({ min: 3, max: 15 }),
    fc.array(fc.nat(), { minLength: 64, maxLength: 64 }),
    fc.integer({ min: 1, max: 4 }),
  )
  .map(([size, rolls, maxSide]) => randomPuzzle(size, rolls, maxSide));

describe('encodeCode', () => {
  it('matches the PLAN §3.4 test vector', () => {
    expect(encodeCode(example5)).toBe(EXAMPLE_CODE);
  });

  it('encodes example5 to the documented bytes', () => {
    expect(decodeBase64Url(encodeCode(example5))).toEqual({ ok: true, value: EXAMPLE_BYTES });
  });

  it('stays within 120 characters for a 12x12 of all 1x1 pieces', () => {
    const pieces = Array.from({ length: 144 }, (_, id) => ({
      id,
      row: Math.floor(id / 12),
      col: id % 12,
      width: 1,
      height: 1,
    }));
    const puzzle: Puzzle = {
      size: 12,
      pieces,
      rowTargets: new Array<number>(12).fill(12),
      colTargets: new Array<number>(12).fill(12),
    };

    expect(encodeCode(puzzle).length).toBeLessThanOrEqual(120);
  });

  it('throws when a piece side is above 4', () => {
    const [first, ...rest] = example5.pieces;
    const wide: Puzzle = {
      ...example5,
      pieces: [{ ...first!, width: 5 }, ...rest],
    };

    expect(() => encodeCode(wide)).toThrow(RangeError);
  });

  it('throws when the size is above 15', () => {
    expect(() => encodeCode({ ...example5, size: 16 })).toThrow(RangeError);
  });
});

describe('decodeCode', () => {
  it('decodes the test vector to example5', () => {
    expect(decodeCode(EXAMPLE_CODE)).toEqual({ ok: true, value: example5 });
  });

  it('round-trips random valid puzzles', () => {
    fc.assert(
      fc.property(puzzleArbitrary, (puzzle) => {
        expect(decodeCode(encodeCode(puzzle))).toEqual({ ok: true, value: puzzle });
      }),
      { seed: 7, numRuns: 300 },
    );
  });

  it('rejects every single-character change of the example code', () => {
    for (let position = 0; position < EXAMPLE_CODE.length; position++) {
      for (const replacement of ALPHABET) {
        if (replacement === EXAMPLE_CODE.charAt(position)) {
          continue;
        }
        const changed = replaceChar(EXAMPLE_CODE, position, replacement);

        expect(errorCodeOf(changed), `${changed} (position ${position})`).not.toBe('ok');
      }
    }
  });

  it('rejects at least 99% of single-character changes over random puzzles', () => {
    let rejected = 0;
    let total = 0;
    fc.assert(
      fc.property(
        puzzleArbitrary,
        fc.nat(),
        fc.integer({ min: 1, max: 63 }),
        (puzzle, positionRoll, shift) => {
          const code = encodeCode(puzzle);
          const position = positionRoll % code.length;
          const replacement = ALPHABET.charAt(
            (ALPHABET.indexOf(code.charAt(position)) + shift) % 64,
          );
          total++;
          if (errorCodeOf(replaceChar(code, position, replacement)) !== 'ok') {
            rejected++;
          }
        },
      ),
      { seed: 11, numRuns: 1000 },
    );

    expect(rejected / total).toBeGreaterThanOrEqual(0.99);
  });

  it.each([
    ['characters outside base64url', 'AQUF+BEA', 'BAD_CODE_CHARS'],
    ['an empty code', '', 'BAD_CODE_LENGTH'],
    ['a code that is too short', 'AQU', 'BAD_CODE_LENGTH'],
    ['an impossible length', 'AQUFE', 'BAD_CODE_LENGTH'],
    ['a code over 200 characters', 'A'.repeat(201), 'BAD_CODE_LENGTH'],
    ['a wrong checksum', 'AQUFEBEAGACANCFCNDIu', 'BAD_CHECKSUM'],
  ])('rejects %s', (_name, code, expected) => {
    expect(errorCodeOf(code)).toBe(expected);
  });

  it('rejects non-zero padding bits in the text', () => {
    // Three full-width rows, the top one kept: 8 bytes, so the 11-character text ends in 2
    // padding bits. Moving its last character one step up the alphabet sets the lowest one.
    const threeRows: Puzzle = {
      size: 3,
      pieces: [0, 1, 2].map((row) => ({ id: row, row, col: 0, width: 3, height: 1 })),
      rowTargets: [3, 0, 0],
      colTargets: [1, 1, 1],
    };
    const code = encodeCode(threeRows);
    const lastIndex = ALPHABET.indexOf(code.charAt(code.length - 1));

    const changed = replaceChar(code, code.length - 1, ALPHABET.charAt(lastIndex + 1));

    expect(code).toHaveLength(11);
    expect(errorCodeOf(changed)).toBe('TRAILING_DATA');
  });

  it('rejects an unsupported version', () => {
    expect(errorCodeOf(codeFromBody([2, ...EXAMPLE_BODY.slice(1)]))).toBe('UNSUPPORTED_VERSION');
  });

  it.each([2, 16, 255])('rejects size %i', (size) => {
    expect(errorCodeOf(codeFromBody([1, size, 0x00, 0x00]))).toBe('BAD_SIZE');
  });

  it('rejects a piece that reaches outside the grid', () => {
    // 3x3 grid whose first piece is 4 wide (nibble 0xc).
    expect(errorCodeOf(codeFromBody([1, 3, 0xc0, 0x00]))).toBe('PIECE_OUT_OF_BOUNDS');
  });

  it('rejects overlapping pieces', () => {
    // 3x3 grid, piece nibbles 0, 1, 0, 4: the 2x1 piece at (1,0) runs into the 1x2 piece at (0,1).
    expect(errorCodeOf(codeFromBody([1, 3, 0x01, 0x04]))).toBe('OVERLAP');
  });

  it('rejects a code that ends before the pieces cover the grid', () => {
    expect(errorCodeOf(codeFromBody([1, 5, 0x41]))).toBe('BAD_CODE_LENGTH');
  });

  it('rejects a code that ends before all targets are given', () => {
    // 3x3 grid of three 3x1 rows (nibbles 8, 8, 8) followed by only 5 of the 6 targets.
    expect(errorCodeOf(codeFromBody([1, 3, 0x88, 0x80, 0x00, 0x00]))).toBe('BAD_CODE_LENGTH');
  });

  it('rejects extra bytes after the targets', () => {
    expect(errorCodeOf(codeFromBody([...EXAMPLE_BODY, 0x00]))).toBe('TRAILING_DATA');
  });

  it('rejects non-zero padding bits in the last byte', () => {
    // 3 pieces + 6 targets = 9 nibbles, so the last nibble is padding and must be 0.
    expect(errorCodeOf(codeFromBody([1, 3, 0x88, 0x80, 0x00, 0x00, 0x01]))).toBe('TRAILING_DATA');
  });

  it('rejects targets above the size', () => {
    const body = [...EXAMPLE_BODY];
    body[FIRST_TARGET_BYTE] = 0x64;

    expect(errorCodeOf(codeFromBody(body))).toBe('BAD_TARGETS');
  });

  it('rejects row targets that do not add up to the column targets', () => {
    const body = [...EXAMPLE_BODY];
    body[FIRST_TARGET_BYTE] = 0x24;

    expect(errorCodeOf(codeFromBody(body))).toBe('BAD_TARGETS');
  });
});
