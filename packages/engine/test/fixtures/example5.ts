import type { Puzzle, Solution } from '../../src/index.js';

/** Pieces as `[row, col, width, height]`, lettered A..J in canonical order (PLAN.md §3.3). */
const EXAMPLE5_PIECES: readonly (readonly [number, number, number, number])[] = [
  [0, 0, 2, 1],
  [0, 2, 1, 2],
  [0, 3, 2, 2],
  [1, 0, 1, 3],
  [1, 1, 1, 1],
  [2, 1, 2, 1],
  [2, 3, 1, 1],
  [2, 4, 1, 3],
  [3, 1, 3, 2],
  [4, 0, 1, 1],
];

/** The 5×5 worked example of PLAN.md §3.3: exactly one solution, grades medium. */
export const example5: Puzzle = {
  size: 5,
  pieces: EXAMPLE5_PIECES.map(([row, col, width, height], id) => ({
    id,
    row,
    col,
    width,
    height,
  })),
  rowTargets: [2, 2, 3, 2, 1],
  colTargets: [2, 1, 1, 1, 1],
};

/** Its unique solution: keep A B D G H (`1101001100`). */
export const example5Solution: Solution = [...'1101001100'].map((digit) => digit === '1');
