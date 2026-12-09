import type { Board } from './types.js';

/** A cell of the grid, 0-based. */
export interface Cell {
  row: number;
  col: number;
}

/** Where a keyboard move goes: one step beyond the current piece, or to the edge of the cell's row or column. */
export type NeighbourDirection =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  /** The first piece of the cell's row. */
  | 'rowStart'
  /** The last piece of the cell's row. */
  | 'rowEnd'
  /** The first piece of the cell's column. */
  | 'colStart'
  /** The last piece of the cell's column. */
  | 'colEnd';

/** The piece reached by a move, and the cell that now lies inside it. */
export interface Neighbour {
  pieceId: number;
  cell: Cell;
}

/** The cell a direction points at; it may lie outside the grid, which the caller treats as "stay". */
function targetCell(board: Board, cell: Cell, direction: NeighbourDirection): Cell {
  const last = board.puzzle.size - 1;
  const piece = board.puzzle.pieces[pieceIdAt(board, cell)];
  if (piece === undefined) {
    throw new RangeError('neighbourPiece: the piece of the cell is missing');
  }
  switch (direction) {
    case 'left':
      return { row: cell.row, col: piece.col - 1 };
    case 'right':
      return { row: cell.row, col: piece.col + piece.width };
    case 'up':
      return { row: piece.row - 1, col: cell.col };
    case 'down':
      return { row: piece.row + piece.height, col: cell.col };
    case 'rowStart':
      return { row: cell.row, col: 0 };
    case 'rowEnd':
      return { row: cell.row, col: last };
    case 'colStart':
      return { row: 0, col: cell.col };
    case 'colEnd':
      return { row: last, col: cell.col };
  }
}

function pieceIdAt(board: Board, cell: Cell): number {
  const pieceId = board.cellPiece[cell.row * board.puzzle.size + cell.col];
  if (pieceId === undefined) {
    throw new RangeError(`neighbourPiece: cell (${cell.row}, ${cell.col}) is outside the board`);
  }
  return pieceId;
}

/**
 * The piece a keyboard move reaches from `cell`, or `null` when nothing changes (the move
 * leaves the grid, or lands in the same piece).
 *
 * `left`/`right`/`up`/`down` step one cell beyond the current piece and keep the other
 * coordinate, so moving right and then left comes back to the piece covering the same row.
 * The four edge directions jump to the edge of the cell's row or column.
 *
 * @throws RangeError if `cell` is outside the board.
 */
export function neighbourPiece(
  board: Board,
  cell: Cell,
  direction: NeighbourDirection,
): Neighbour | null {
  const size = board.puzzle.size;
  const target = targetCell(board, cell, direction);
  const isOutside = target.row < 0 || target.col < 0 || target.row >= size || target.col >= size;
  if (isOutside) {
    return null;
  }
  const pieceId = pieceIdAt(board, target);
  if (pieceId === pieceIdAt(board, cell)) {
    return null;
  }
  return { pieceId, cell: target };
}
