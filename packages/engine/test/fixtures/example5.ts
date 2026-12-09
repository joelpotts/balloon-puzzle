import type { Puzzle, Solution } from '../../src/index.js';

/** Pieces as `[row, col, width, height]`, lettered A..N in canonical order (PLAN.md §3.3). */
const EXAMPLE5_PIECES: readonly (readonly [number, number, number, number])[] = [
  [0, 0, 1, 1],
  [0, 1, 2, 2],
  [0, 3, 1, 2],
  [0, 4, 1, 1],
  [1, 0, 1, 2],
  [1, 4, 1, 2],
  [2, 1, 1, 1],
  [2, 2, 1, 1],
  [2, 3, 1, 2],
  [3, 0, 3, 1],
  [3, 4, 1, 1],
  [4, 0, 1, 1],
  [4, 1, 3, 1],
  [4, 4, 1, 1],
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
  rowTargets: [3, 4, 2, 1, 4],
  colTargets: [2, 3, 4, 3, 2],
};

/** Its unique solution: keep B C E H K M N (`01101001001011`). */
export const example5Solution: Solution = [...'01101001001011'].map((digit) => digit === '1');
