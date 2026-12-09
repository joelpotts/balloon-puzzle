import type { Rng } from '../rng.js';
import type { Piece } from '../types.js';
import type { ShapeWeight, SizeProfile } from './profiles.js';

/** A top-left cell, 0-based. */
interface Corner {
  row: number;
  col: number;
}

const SINGLE_CELL: ShapeWeight = { w: 1, h: 1, weight: 1 };

/** True when the shape respects the profile's side and area limits. */
function isWithinLimits(shape: ShapeWeight, profile: SizeProfile): boolean {
  return Math.max(shape.w, shape.h) <= profile.maxSide && shape.w * shape.h <= profile.maxArea;
}

/** True when the shape placed at `corner` is in bounds and covers only free cells. */
function fits(covered: boolean[], size: number, shape: ShapeWeight, corner: Corner): boolean {
  if (corner.row + shape.h > size || corner.col + shape.w > size) {
    return false;
  }
  for (let r = corner.row; r < corner.row + shape.h; r++) {
    for (let c = corner.col; c < corner.col + shape.w; c++) {
      if (covered[r * size + c] === true) {
        return false;
      }
    }
  }
  return true;
}

function markCovered(covered: boolean[], size: number, shape: ShapeWeight, corner: Corner): void {
  for (let r = corner.row; r < corner.row + shape.h; r++) {
    for (let c = corner.col; c < corner.col + shape.w; c++) {
      covered[r * size + c] = true;
    }
  }
}

/**
 * Tiles an N×N grid with random rectangles (PLAN.md §3.7). Scans the cells row-major; at each
 * uncovered cell it picks, by weight, one of the profile's shapes that fit (in declared order),
 * or a 1×1 when none fits. Ids follow placement order, which is canonical order.
 *
 * The scan order, the shape order and the draw are all part of generation: changing any of them
 * changes every generated puzzle and needs a `GENERATOR_VERSION` bump.
 */
export function randomTiling(size: number, profile: SizeProfile, rng: Rng): Piece[] {
  const covered = new Array<boolean>(size * size).fill(false);
  const pieces: Piece[] = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (covered[row * size + col] === true) {
        continue;
      }
      const corner = { row, col };
      const options = profile.shapes
        .filter((shape) => isWithinLimits(shape, profile) && fits(covered, size, shape, corner))
        .map((shape) => ({ item: shape, weight: shape.weight }));
      const shape = options.length > 0 ? rng.weighted(options) : SINGLE_CELL;
      markCovered(covered, size, shape, corner);
      pieces.push({ id: pieces.length, row, col, width: shape.w, height: shape.h });
    }
  }
  return pieces;
}
