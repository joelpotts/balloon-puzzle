import type { Board, LineRef, Piece, Puzzle, Result } from './types.js';
import { fail, ok } from './util/result.js';

const MIN_SIZE = 3;
const MAX_SIZE = 15;
const MIN_PIECE_SIDE = 1;
const MAX_PIECE_SIDE = 4;
const MAX_PIECES = 225;
const UNCOVERED = -1;

/**
 * Builds a board: the puzzle plus the line, piece and cell indices every other module uses.
 * See PLAN.md §3.1 and §3.2.
 *
 * @throws Error if the puzzle is invalid; run `validatePuzzle` first on untrusted input.
 */
export function buildBoard(puzzle: Puzzle): Board {
  const validation = validatePuzzle(puzzle);
  if (!validation.ok) {
    const { code, message } = validation.error;
    throw new Error(`buildBoard: invalid puzzle (${code}: ${message})`);
  }

  const { size, pieces } = puzzle;
  const lines = listLines(size);
  const cellPiece = mapCellsToPieces(size, pieces);
  const pieceLines = pieces.map((piece) =>
    lines.flatMap((_, lineId) => (pieceTouchesLine(size, piece, lineId) ? [lineId] : [])),
  );
  const linePieces = lines.map((_, lineId) =>
    pieces.filter((piece) => pieceTouchesLine(size, piece, lineId)).map((piece) => piece.id),
  );
  const lineWeights = linePieces.map((pieceIds, lineId) =>
    pieceIds.map((pieceId) => weightInLine(size, pieces[pieceId]!, lineId)),
  );

  return { puzzle, lines, linePieces, lineWeights, pieceLines, cellPiece };
}

/**
 * The cells a piece covers in one line it touches (PLAN.md §2 fact 1): its width in a row, its
 * height in a column. Line ids are rows `0..N-1`, then columns.
 */
export function weightInLine(size: number, piece: Readonly<Piece>, lineId: number): number {
  return lineId < size ? piece.width : piece.height;
}

/**
 * Checks an untrusted, in-memory puzzle: shape, bounds, perfect tiling, canonical order,
 * target ranges and Σ row targets = Σ column targets (PLAN.md §3.3). Does not check uniqueness of the solution.
 */
export function validatePuzzle(input: unknown): Result<Puzzle> {
  if (!isRecord(input)) {
    return fail('BAD_SHAPE', 'A puzzle must be an object.');
  }
  const { size, pieces: rawPieces, rowTargets, colTargets } = input;
  if (!isInteger(size)) {
    return fail('BAD_SHAPE', 'size must be an integer.', 'size');
  }
  const pieces = readPieces(rawPieces);
  if (!pieces.ok) {
    return pieces;
  }
  if (!isIntegerArray(rowTargets)) {
    return fail('BAD_SHAPE', 'rowTargets must be an array of integers.', 'rowTargets');
  }
  if (!isIntegerArray(colTargets)) {
    return fail('BAD_SHAPE', 'colTargets must be an array of integers.', 'colTargets');
  }

  const tiling = validateTiling(size, pieces.value);
  if (!tiling.ok) {
    return tiling;
  }
  const badTargets =
    findBadTarget(size, rowTargets, 'rowTargets') ?? findBadTarget(size, colTargets, 'colTargets');
  if (badTargets) {
    return badTargets;
  }
  if (sum(rowTargets) !== sum(colTargets)) {
    // PLAN.md §2 fact 5: both sums count the standing cells, so they must agree.
    return fail(
      'BAD_TARGETS',
      'The row targets and the column targets must add up to the same total.',
    );
  }
  return ok({ size, pieces: pieces.value, rowTargets, colTargets });
}

/**
 * Converts a per-cell piece-label grid (row-major, any non-negative integer labels) into
 * canonical pieces. Each label must form a solid rectangle. Handy for hand-written fixtures.
 */
export function tilingFromCells(size: number, cellPiece: readonly number[]): Result<Piece[]> {
  if (!isInteger(size)) {
    return fail('BAD_SHAPE', 'size must be an integer.', 'size');
  }
  if (size < MIN_SIZE || size > MAX_SIZE) {
    return fail('BAD_SIZE', `size must be between ${MIN_SIZE} and ${MAX_SIZE}.`, 'size');
  }
  if (
    cellPiece.length !== size * size ||
    !cellPiece.every((label) => isInteger(label) && label >= 0)
  ) {
    return fail('BAD_SHAPE', 'cellPiece must hold one non-negative integer label per cell.');
  }

  const pieces: Piece[] = [];
  // Labels are met in row-major order, and a rectangle's first cell is its top-left cell,
  // so the order of first appearance is already the canonical order.
  for (const [label, firstCell] of firstCellOfEachLabel(cellPiece)) {
    const piece = readRectangle(size, cellPiece, label, pieces.length);
    if (!piece) {
      return fail(
        'NOT_RECTANGLE',
        'Every label must cover a solid rectangle.',
        `cellPiece[${firstCell}]`,
      );
    }
    pieces.push(piece);
  }
  return validateTiling(size, pieces);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

function isIntegerArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.every(isInteger);
}

function isPiece(value: unknown): value is Piece {
  return (
    isRecord(value) && [value.id, value.row, value.col, value.width, value.height].every(isInteger)
  );
}

function readPieces(value: unknown): Result<Piece[]> {
  if (!Array.isArray(value)) {
    return fail('BAD_SHAPE', 'pieces must be an array.', 'pieces');
  }
  const pieces: Piece[] = [];
  for (const [index, item] of value.entries()) {
    if (!isPiece(item)) {
      return fail(
        'BAD_SHAPE',
        'A piece needs integer id, row, col, width and height.',
        `pieces[${index}]`,
      );
    }
    pieces.push({
      id: item.id,
      row: item.row,
      col: item.col,
      width: item.width,
      height: item.height,
    });
  }
  return ok(pieces);
}

/** Checks size, piece count, piece bounds, perfect coverage and canonical order. */
function validateTiling(size: number, pieces: readonly Piece[]): Result<Piece[]> {
  if (size < MIN_SIZE || size > MAX_SIZE) {
    return fail('BAD_SIZE', `size must be between ${MIN_SIZE} and ${MAX_SIZE}.`, 'size');
  }
  if (pieces.length > MAX_PIECES) {
    return fail('TOO_MANY_PIECES', `A puzzle has at most ${MAX_PIECES} pieces.`, 'pieces');
  }
  for (const [index, piece] of pieces.entries()) {
    const problem = checkPieceBounds(size, piece, index);
    if (problem) {
      return problem;
    }
  }
  const coverage = checkCoverage(size, pieces);
  if (!coverage.ok) {
    return coverage;
  }
  return checkCanonicalOrder(size, pieces);
}

function checkPieceBounds(size: number, piece: Piece, index: number): Result<never> | null {
  const path = `pieces[${index}]`;
  const sides = [piece.width, piece.height];
  if (sides.some((side) => side < MIN_PIECE_SIDE || side > MAX_PIECE_SIDE)) {
    return fail(
      'PIECE_TOO_LARGE',
      `A piece is ${MIN_PIECE_SIDE} to ${MAX_PIECE_SIDE} cells wide and tall.`,
      path,
    );
  }
  const isInside =
    piece.row >= 0 &&
    piece.col >= 0 &&
    piece.row + piece.height <= size &&
    piece.col + piece.width <= size;
  return isInside ? null : fail('PIECE_OUT_OF_BOUNDS', 'A piece must lie inside the grid.', path);
}

/** Paints every piece onto the grid and reports the first overlap, then the first gap. */
function checkCoverage(size: number, pieces: readonly Piece[]): Result<null> {
  const cells: number[] = new Array<number>(size * size).fill(UNCOVERED);
  for (const [index, piece] of pieces.entries()) {
    for (const cellIndex of cellsOfPiece(size, piece)) {
      if (cells[cellIndex] !== UNCOVERED) {
        return fail('OVERLAP', 'A piece overlaps an earlier piece.', `pieces[${index}]`);
      }
      cells[cellIndex] = index;
    }
  }
  const gapIndex = cells.indexOf(UNCOVERED);
  if (gapIndex !== UNCOVERED) {
    const row = Math.floor(gapIndex / size) + 1;
    const col = (gapIndex % size) + 1;
    return fail('GAP', `No piece covers the cell at row ${row}, column ${col}.`);
  }
  return ok(null);
}

function checkCanonicalOrder(size: number, pieces: readonly Piece[]): Result<Piece[]> {
  let previousTopLeft = UNCOVERED;
  for (const [index, piece] of pieces.entries()) {
    const topLeft = piece.row * size + piece.col;
    if (piece.id !== index || topLeft <= previousTopLeft) {
      return fail(
        'NOT_CANONICAL',
        'Pieces must be sorted by top-left cell, and each id must equal its index.',
        `pieces[${index}]`,
      );
    }
    previousTopLeft = topLeft;
  }
  return ok([...pieces]);
}

function findBadTarget(
  size: number,
  targets: readonly number[],
  name: string,
): Result<never> | null {
  if (targets.length !== size) {
    return fail('BAD_TARGETS', `${name} must have exactly ${size} values.`, name);
  }
  const badIndex = targets.findIndex((target) => target < 0 || target > size);
  return badIndex === UNCOVERED
    ? null
    : fail('BAD_TARGETS', `Each target must be between 0 and ${size}.`, `${name}[${badIndex}]`);
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function cellsOfPiece(size: number, piece: Piece): number[] {
  const cellIndices: number[] = [];
  for (let r = piece.row; r < piece.row + piece.height; r++) {
    for (let c = piece.col; c < piece.col + piece.width; c++) {
      cellIndices.push(r * size + c);
    }
  }
  return cellIndices;
}

function mapCellsToPieces(size: number, pieces: readonly Piece[]): number[] {
  const cellPiece: number[] = new Array<number>(size * size).fill(UNCOVERED);
  for (const piece of pieces) {
    for (const cellIndex of cellsOfPiece(size, piece)) {
      cellPiece[cellIndex] = piece.id;
    }
  }
  return cellPiece;
}

function listLines(size: number): LineRef[] {
  const rows = Array.from({ length: size }, (_, index): LineRef => ({ axis: 'row', index }));
  const cols = Array.from({ length: size }, (_, index): LineRef => ({ axis: 'col', index }));
  return [...rows, ...cols];
}

/** PLAN.md §2 fact 1: a piece touches a row or column iff the line crosses its span. */
function pieceTouchesLine(size: number, piece: Piece, lineId: number): boolean {
  if (lineId < size) {
    return piece.row <= lineId && lineId < piece.row + piece.height;
  }
  const col = lineId - size;
  return piece.col <= col && col < piece.col + piece.width;
}

/** Maps each label to the row-major index of its first cell, in order of first appearance. */
function firstCellOfEachLabel(cellPiece: readonly number[]): Map<number, number> {
  const firstCells = new Map<number, number>();
  for (const [cellIndex, label] of cellPiece.entries()) {
    if (!firstCells.has(label)) {
      firstCells.set(label, cellIndex);
    }
  }
  return firstCells;
}

/** Returns the piece formed by all cells with this label, or null if they aren't a solid rectangle. */
function readRectangle(
  size: number,
  cellPiece: readonly number[],
  label: number,
  id: number,
): Piece | null {
  const cellIndices = [...cellPiece.keys()].filter((cellIndex) => cellPiece[cellIndex] === label);
  const rows = cellIndices.map((cellIndex) => Math.floor(cellIndex / size));
  const cols = cellIndices.map((cellIndex) => cellIndex % size);
  const row = Math.min(...rows);
  const col = Math.min(...cols);
  const height = Math.max(...rows) - row + 1;
  const width = Math.max(...cols) - col + 1;
  return cellIndices.length === width * height ? { id, row, col, width, height } : null;
}
