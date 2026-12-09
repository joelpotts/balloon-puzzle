import type { Board } from '@game/engine';

/** A cell of the grid, 0-based. */
export interface Cursor {
  row: number;
  col: number;
}

/** Where a key moves the cursor (PLAN §6.4). */
export type FocusDirection =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  /** Home: the first piece of the cursor's row. */
  | 'rowStart'
  /** End: the last piece of the cursor's row. */
  | 'rowEnd'
  /** PageUp: the first piece of the cursor's column. */
  | 'colStart'
  /** PageDown: the last piece of the cursor's column. */
  | 'colEnd';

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

/** The cell a key points at; it may lie outside the grid, which the caller treats as "stay". */
function targetCell(board: Board, cursor: Cursor, direction: FocusDirection): Cursor {
  const last = board.puzzle.size - 1;
  const piece = board.puzzle.pieces[pieceAt(board, cursor)];
  if (piece === undefined) {
    throw new Error('The cursor piece is missing');
  }
  switch (direction) {
    case 'left':
      return { row: cursor.row, col: piece.col - 1 };
    case 'right':
      return { row: cursor.row, col: piece.col + piece.width };
    case 'up':
      return { row: piece.row - 1, col: cursor.col };
    case 'down':
      return { row: piece.row + piece.height, col: cursor.col };
    case 'rowStart':
      return { row: cursor.row, col: 0 };
    case 'rowEnd':
      return { row: cursor.row, col: last };
    case 'colStart':
      return { row: 0, col: cursor.col };
    case 'colEnd':
      return { row: last, col: cursor.col };
  }
}

/**
 * Where focus goes when a navigation key is pressed, or `null` when nothing changes.
 *
 * Arrows step one cell beyond the current piece, keeping the cursor's other coordinate, so
 * moving right and then left comes back to the same piece (the one still covering the cursor's
 * row). Home/End/PageUp/PageDown jump to the edge of the cursor's row or column.
 */
export function nextFocusPiece(
  board: Board,
  cursor: Cursor,
  direction: FocusDirection,
): FocusTarget | null {
  const size = board.puzzle.size;
  const target = targetCell(board, cursor, direction);
  const isOutside = target.row < 0 || target.col < 0 || target.row >= size || target.col >= size;
  if (isOutside) {
    return null;
  }
  const pieceId = pieceAt(board, target);
  if (pieceId === pieceAt(board, cursor)) {
    return null;
  }
  return { pieceId, cursor: target };
}
