import { validatePuzzle } from '../board.js';
import type { Piece, Puzzle, Result } from '../types.js';
import { fail, ok } from '../util/result.js';
import { decodeBase64Url, encodeBase64Url } from './base64url.js';
import { crc8 } from './crc8.js';

const CODE_VERSION = 1;
const MIN_SIZE = 3;
const MAX_SIZE = 15;
const MAX_PIECE_SIDE = 4;
const MAX_CODE_LENGTH = 200;
const HEADER_BYTES = 2;
const CHECKSUM_BYTES = 1;
const NIBBLES_PER_BYTE = 2;
const NIBBLE_BITS = 4;
const NIBBLE_MASK = 0xf;
const SIDE_SHIFT = 2;
const SIDE_MASK = 0x3;
const UNCOVERED = -1;

/**
 * Encodes a puzzle as a compact, URL-safe share code. The code carries the targets, not the
 * solution, so it is not a spoiler. See PLAN.md §3.4.
 *
 * @throws RangeError if a piece side is above 4 or the size is above 15 (format limits).
 */
export function encodeCode(puzzle: Puzzle): string {
  if (puzzle.size > MAX_SIZE) {
    throw new RangeError(`encodeCode: size ${puzzle.size} is above ${MAX_SIZE}`);
  }
  const nibbles = [
    ...puzzle.pieces.map(encodePieceShape),
    ...puzzle.rowTargets,
    ...puzzle.colTargets,
  ];
  const body = [CODE_VERSION, puzzle.size, ...packNibbles(nibbles)];
  return encodeBase64Url([...body, crc8(body)]);
}

/**
 * Decodes a share code from untrusted input; the result is validated with `validatePuzzle`.
 * Error codes: `BAD_CODE_CHARS`, `BAD_CODE_LENGTH`, `BAD_CHECKSUM`, `UNSUPPORTED_VERSION`,
 * `BAD_SIZE`, `PIECE_OUT_OF_BOUNDS`, `OVERLAP`, `TRAILING_DATA`, `BAD_TARGETS`.
 */
export function decodeCode(code: string): Result<Puzzle> {
  if (code.length > MAX_CODE_LENGTH) {
    return fail('BAD_CODE_LENGTH', `The code is longer than ${MAX_CODE_LENGTH} characters.`);
  }
  const decoded = decodeBase64Url(code);
  if (!decoded.ok) {
    return decoded;
  }
  const bytes = decoded.value;
  if (bytes.length < HEADER_BYTES + CHECKSUM_BYTES) {
    return fail('BAD_CODE_LENGTH', 'The code is too short.');
  }
  const body = bytes.slice(0, -CHECKSUM_BYTES);
  if (crc8(body) !== bytes[bytes.length - CHECKSUM_BYTES]) {
    return fail('BAD_CHECKSUM', 'The code is damaged: its checksum does not match.');
  }
  const [version, size] = body;
  if (version !== CODE_VERSION) {
    return fail('UNSUPPORTED_VERSION', `Code version ${String(version)} is not supported.`);
  }
  if (size === undefined || size < MIN_SIZE || size > MAX_SIZE) {
    return fail('BAD_SIZE', `size must be between ${MIN_SIZE} and ${MAX_SIZE}.`);
  }
  return decodeBitstream(size, unpackNibbles(body.slice(HEADER_BYTES)));
}

function encodePieceShape(piece: Piece): number {
  if (piece.width > MAX_PIECE_SIDE || piece.height > MAX_PIECE_SIDE) {
    throw new RangeError(
      `encodeCode: piece ${piece.id} is ${piece.width}x${piece.height}, sides must be at most ${MAX_PIECE_SIDE}`,
    );
  }
  return ((piece.width - 1) << SIDE_SHIFT) | (piece.height - 1);
}

/** Packs 4-bit values MSB-first, zero-padding the last byte. */
function packNibbles(nibbles: readonly number[]): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < nibbles.length; i += NIBBLES_PER_BYTE) {
    const high = nibbles[i] ?? 0;
    const low = nibbles[i + 1] ?? 0;
    bytes.push((high << NIBBLE_BITS) | low);
  }
  return bytes;
}

function unpackNibbles(bytes: readonly number[]): number[] {
  return bytes.flatMap((byte) => [byte >> NIBBLE_BITS, byte & NIBBLE_MASK]);
}

function decodeBitstream(size: number, nibbles: readonly number[]): Result<Puzzle> {
  const pieces = readPieces(size, nibbles);
  if (!pieces.ok) {
    return pieces;
  }
  const targetsStart = pieces.value.length;
  const targetsEnd = targetsStart + 2 * size;
  if (nibbles.length < targetsEnd) {
    return fail('BAD_CODE_LENGTH', 'The code ends before all targets are given.');
  }
  const leftover = nibbles.slice(targetsEnd);
  // Padding is at most one zero nibble; anything else is extra data.
  if (leftover.length > 1 || leftover.some((nibble) => nibble !== 0)) {
    return fail('TRAILING_DATA', 'The code has data after the last target.');
  }
  const targets = nibbles.slice(targetsStart, targetsEnd);
  if (targets.some((target) => target > size)) {
    return fail('BAD_TARGETS', `Every target must be between 0 and ${size}.`);
  }
  return validatePuzzle({
    size,
    pieces: pieces.value,
    rowTargets: targets.slice(0, size),
    colTargets: targets.slice(size),
  });
}

/** Reads piece shapes until every cell is covered; each piece starts at the next free cell. */
function readPieces(size: number, nibbles: readonly number[]): Result<Piece[]> {
  const covered: number[] = new Array<number>(size * size).fill(UNCOVERED);
  const pieces: Piece[] = [];
  let cell = 0;
  while (cell < covered.length) {
    const nibble = nibbles[pieces.length];
    if (nibble === undefined) {
      return fail('BAD_CODE_LENGTH', 'The code ends before the pieces cover the grid.');
    }
    const piece: Piece = {
      id: pieces.length,
      row: Math.floor(cell / size),
      col: cell % size,
      width: (nibble >> SIDE_SHIFT) + 1,
      height: (nibble & SIDE_MASK) + 1,
    };
    const placed = placePiece(size, covered, piece);
    if (!placed.ok) {
      return placed;
    }
    pieces.push(piece);
    while (cell < covered.length && covered[cell] !== UNCOVERED) {
      cell++;
    }
  }
  return ok(pieces);
}

/** Marks the piece's cells in `covered` (mutated in place), or reports why it does not fit. */
function placePiece(size: number, covered: number[], piece: Piece): Result<true> {
  const path = `pieces[${piece.id}]`;
  if (piece.row + piece.height > size || piece.col + piece.width > size) {
    return fail('PIECE_OUT_OF_BOUNDS', 'A piece reaches outside the grid.', path);
  }
  for (let r = piece.row; r < piece.row + piece.height; r++) {
    for (let c = piece.col; c < piece.col + piece.width; c++) {
      if (covered[r * size + c] !== UNCOVERED) {
        return fail('OVERLAP', 'Two pieces cover the same cell.', path);
      }
      covered[r * size + c] = piece.id;
    }
  }
  return ok(true);
}
