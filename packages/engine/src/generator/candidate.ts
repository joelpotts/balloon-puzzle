import { buildBoard } from '../board.js';
import { computeTargets } from '../rules.js';
import type { Board, Piece, Solution } from '../types.js';

/** A puzzle the generator is working on: a board whose targets come from `solution`. */
export interface Candidate {
  board: Board;
  /** The intended solution, indexed by piece id. */
  solution: Solution;
}

/**
 * Builds the board for a tiling and an intended solution, with every target derived from the
 * solution, so the solution always satisfies the board.
 */
export function buildCandidate(size: number, pieces: Piece[], solution: Solution): Candidate {
  const zeros = new Array<number>(size).fill(0);
  const blankBoard = buildBoard({ size, pieces, rowTargets: zeros, colTargets: [...zeros] });
  const { rows, cols } = computeTargets(blankBoard, solution);
  // The derived indices do not depend on the targets, so the blank board's indices are reused.
  const board = {
    ...blankBoard,
    puzzle: { ...blankBoard.puzzle, rowTargets: rows, colTargets: cols },
  };
  return { board, solution };
}
