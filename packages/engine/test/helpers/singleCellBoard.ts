import { buildBoard } from '../../src/index.js';
import type { Board, Piece } from '../../src/index.js';

/** A board of `size`×`size` single-cell pieces, so piece id is `row * size + col`. */
export function singleCellBoard(size: number, rowTargets: number[], colTargets: number[]): Board {
  const pieces: Piece[] = Array.from({ length: size * size }, (_, id) => ({
    id,
    row: Math.floor(id / size),
    col: id % size,
    width: 1,
    height: 1,
  }));
  return buildBoard({ size, pieces, rowTargets, colTargets });
}
