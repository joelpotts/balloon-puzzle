import type { Rng } from '../rng.js';
import type { Board, Piece, Solution } from '../types.js';
import { buildCandidate } from './candidate.js';
import type { Candidate } from './candidate.js';
import type { SizeProfile } from './profiles.js';

/** A piece's position and shape, without an id. */
type Rectangle = Omit<Piece, 'id'>;

/** A piece of the merged tiling, before ids are assigned. */
interface MergeEntry {
  rectangle: Rectangle;
  isKept: boolean;
}

/**
 * Removes one source of ambiguity by merging a piece that two solutions disagree on with a
 * neighbour (PLAN.md §3.7 "Repair by merge"):
 * 1. `D` = the pieces where the intended solution and the first other found solution differ,
 *    ascending, then shuffled with `rng`.
 * 2. For each piece of `D`, its orthogonal neighbours are tried in ascending id order; the first
 *    one whose union with it is a rectangle within the profile's `maxSide` and `maxArea` wins.
 * 3. The merged piece's state is drawn with `rng.int(2)` (1 = kept), the pieces are put back in
 *    canonical order and the targets are recomputed.
 *
 * Part of generation: changing any step changes generated puzzles (`GENERATOR_VERSION`).
 *
 * @param foundSolutions Solutions from `countSolutions`; at least one must differ from the intended one.
 * @returns The repaired candidate, or null when no piece of `D` has a mergeable neighbour.
 * @throws RangeError if every found solution equals the intended one.
 */
export function repairByMerge(
  candidate: Candidate,
  foundSolutions: readonly Solution[],
  profile: SizeProfile,
  rng: Rng,
): Candidate | null {
  const other = foundSolutions.find((found) => !isSameSolution(found, candidate.solution));
  if (other === undefined) {
    throw new RangeError('repairByMerge: no found solution differs from the intended one');
  }
  const differing = rng.shuffle(differingPieceIds(candidate.solution, other));
  for (const pieceId of differing) {
    const partnerId = findMergePartner(candidate.board, pieceId, profile);
    if (partnerId !== null) {
      return mergePieces(candidate, [pieceId, partnerId], rng.int(2) === 1);
    }
  }
  return null;
}

function isSameSolution(a: Solution, b: Solution): boolean {
  return a.length === b.length && a.every((kept, pieceId) => kept === b[pieceId]);
}

/** Piece ids where the two solutions differ, ascending. */
function differingPieceIds(a: Solution, b: Solution): number[] {
  return a.flatMap((kept, pieceId) => (kept === b[pieceId] ? [] : [pieceId]));
}

/** The lowest-id orthogonal neighbour that merges with the piece into an allowed rectangle. */
function findMergePartner(board: Board, pieceId: number, profile: SizeProfile): number | null {
  const piece = pieceById(board, pieceId);
  for (const neighbourId of neighbourIds(board, piece)) {
    const merged = mergedRectangle(piece, pieceById(board, neighbourId));
    if (merged !== null && isWithinLimits(merged, profile)) {
      return neighbourId;
    }
  }
  return null;
}

function pieceById(board: Board, pieceId: number): Piece {
  const piece = board.puzzle.pieces[pieceId];
  if (piece === undefined) {
    throw new RangeError(`repairByMerge: no piece with id ${pieceId}`);
  }
  return piece;
}

/** Ids of the pieces sharing an edge with `piece`, ascending. */
function neighbourIds(board: Board, piece: Piece): number[] {
  const { size } = board.puzzle;
  const cells: [number, number][] = [];
  for (let r = piece.row; r < piece.row + piece.height; r++) {
    cells.push([r, piece.col - 1], [r, piece.col + piece.width]);
  }
  for (let c = piece.col; c < piece.col + piece.width; c++) {
    cells.push([piece.row - 1, c], [piece.row + piece.height, c]);
  }
  const ids = new Set<number>();
  for (const [r, c] of cells) {
    const id = r >= 0 && r < size && c >= 0 && c < size ? board.cellPiece[r * size + c] : undefined;
    if (id !== undefined) {
      ids.add(id);
    }
  }
  return [...ids].sort((a, b) => a - b);
}

/** The rectangle covering both pieces, or null when their union is not a rectangle. */
function mergedRectangle(a: Piece, b: Piece): Rectangle | null {
  const sideBySide =
    a.row === b.row &&
    a.height === b.height &&
    (a.col + a.width === b.col || b.col + b.width === a.col);
  const stacked =
    a.col === b.col &&
    a.width === b.width &&
    (a.row + a.height === b.row || b.row + b.height === a.row);
  if (!sideBySide && !stacked) {
    return null;
  }
  const row = Math.min(a.row, b.row);
  const col = Math.min(a.col, b.col);
  return {
    row,
    col,
    width: Math.max(a.col + a.width, b.col + b.width) - col,
    height: Math.max(a.row + a.height, b.row + b.height) - row,
  };
}

function isWithinLimits(shape: Rectangle, profile: SizeProfile): boolean {
  return (
    Math.max(shape.width, shape.height) <= profile.maxSide &&
    shape.width * shape.height <= profile.maxArea
  );
}

/**
 * Replaces the two pieces with their union (kept when `isMergedKept`), re-sorts the pieces by
 * top-left cell, renumbers them and remaps the solution.
 */
function mergePieces(
  candidate: Candidate,
  mergedIds: readonly [number, number],
  isMergedKept: boolean,
): Candidate {
  const { board, solution } = candidate;
  const [firstId, secondId] = mergedIds;
  const merged = mergedRectangle(pieceById(board, firstId), pieceById(board, secondId));
  if (merged === null) {
    throw new RangeError('repairByMerge: the pieces do not form a rectangle');
  }
  const { size } = board.puzzle;
  const entries = board.puzzle.pieces
    .filter((piece) => piece.id !== firstId && piece.id !== secondId)
    .map((piece): MergeEntry => ({ rectangle: piece, isKept: solution[piece.id] === true }));
  entries.push({ rectangle: merged, isKept: isMergedKept });
  const topLeftIndex = ({ row, col }: Rectangle): number => row * size + col;
  entries.sort((a, b) => topLeftIndex(a.rectangle) - topLeftIndex(b.rectangle));

  const pieces = entries.map(({ rectangle: { row, col, width, height } }, id) => ({
    id,
    row,
    col,
    width,
    height,
  }));
  return buildCandidate(
    size,
    pieces,
    entries.map(({ isKept }) => isKept),
  );
}
