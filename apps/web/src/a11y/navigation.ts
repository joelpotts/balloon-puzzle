import { neighbourPiece } from '@game/engine';
import type { Board, Cell, NeighbourDirection } from '@game/engine';

/** A cell of the grid, 0-based. */
export type Cursor = Cell;

/** Where a key moves the cursor (PLAN §6.4): arrows, or Home/End/PageUp/PageDown for the edges. */
export type FocusDirection = NeighbourDirection;

/** The piece to focus next and the cursor cell that now lies inside it. */
export interface FocusTarget {
  pieceId: number;
  cursor: Cursor;
}

/** The id of the piece covering a cell. */
export function pieceAt(board: Board, cursor: Cursor): number {
  const pieceId = board.cellPiece[cursor.row * board.puzzle.size + cursor.col];
  if (pieceId === undefined) {
    throw new Error(`Cell (${cursor.row}, ${cursor.col}) is outside the board`);
  }
  return pieceId;
}

/**
 * Where focus goes when a navigation key is pressed, or `null` when nothing changes.
 * The rules live in the engine (`neighbourPiece`) so that the CLI shares them.
 */
export function nextFocusPiece(
  board: Board,
  cursor: Cursor,
  direction: FocusDirection,
): FocusTarget | null {
  const neighbour = neighbourPiece(board, cursor, direction);
  return neighbour === null ? null : { pieceId: neighbour.pieceId, cursor: neighbour.cell };
}
