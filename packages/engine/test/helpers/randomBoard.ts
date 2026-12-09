import fc from 'fast-check';

import { buildBoard, tilingFromCells } from '../../src/index.js';
import type { Board } from '../../src/index.js';

const MAX_SIDE = 4;
const DEFAULT_STOP_ONE_IN = 3;

/**
 * Splits a region into rectangles with sides of at most 4 cells, using `choices` as the
 * source of randomness. A region that may still be split stays whole with chance
 * `1 / stopOneIn`. Returns one rectangle per entry.
 */
function splitRegion(
  region: { row: number; col: number; width: number; height: number },
  choices: () => number,
  stopOneIn: number,
): { row: number; col: number; width: number; height: number }[] {
  const { row, col, width, height } = region;
  const mustSplit = width > MAX_SIDE || height > MAX_SIDE;
  const canSplit = width > 1 || height > 1;
  if (!canSplit || (!mustSplit && choices() % stopOneIn === 0)) {
    return [region];
  }
  const splitVertically = width > 1 && (height === 1 || choices() % 2 === 0);
  if (splitVertically) {
    const left = 1 + (choices() % (width - 1));
    return [
      ...splitRegion({ row, col, width: left, height }, choices, stopOneIn),
      ...splitRegion({ row, col: col + left, width: width - left, height }, choices, stopOneIn),
    ];
  }
  const top = 1 + (choices() % (height - 1));
  return [
    ...splitRegion({ row, col, width, height: top }, choices, stopOneIn),
    ...splitRegion({ row: row + top, col, width, height: height - top }, choices, stopOneIn),
  ];
}

/** Builds a board with a random tiling and all-zero targets from a list of random integers.
 * A smaller `stopOneIn` gives larger pieces (1 never splits a region that fits a piece). */
export function randomBoard(
  size: number,
  randomInts: readonly number[],
  stopOneIn: number = DEFAULT_STOP_ONE_IN,
): Board {
  let next = 0;
  const choices = (): number => randomInts[next++ % randomInts.length] ?? 0;
  const rectangles = splitRegion({ row: 0, col: 0, width: size, height: size }, choices, stopOneIn);
  const labels: number[] = new Array<number>(size * size).fill(0);
  for (const [label, { row, col, width, height }] of rectangles.entries()) {
    for (let r = row; r < row + height; r++) {
      for (let c = col; c < col + width; c++) {
        labels[r * size + c] = label;
      }
    }
  }
  const tiling = tilingFromCells(size, labels);
  if (!tiling.ok) {
    throw new Error(`test generator produced an invalid tiling: ${tiling.error.code}`);
  }
  const zeros = new Array<number>(size).fill(0);
  return buildBoard({ size, pieces: tiling.value, rowTargets: zeros, colTargets: [...zeros] });
}

/** fast-check arbitrary of valid boards (3..15, random rectangle tilings, all-zero targets). */
export function randomBoardArbitrary(): fc.Arbitrary<Board> {
  return fc
    .tuple(
      fc.integer({ min: 3, max: 15 }),
      fc.array(fc.nat(1000), { minLength: 1, maxLength: 200 }),
    )
    .map(([size, randomInts]) => randomBoard(size, randomInts));
}
