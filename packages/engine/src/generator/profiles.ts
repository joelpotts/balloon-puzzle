import type { Tier } from '../types.js';

/** A piece shape and its integer weight in a size profile. */
export interface ShapeWeight {
  /** Width in cells (columns). */
  w: number;
  /** Height in cells (rows). */
  h: number;
  /** Integer weight; 0-weight shapes are left out of the profile. */
  weight: number;
}

/** How big the pieces of a generated puzzle are, and how many of them are kept (PLAN.md §3.7). */
export interface SizeProfile {
  /** Both orientations are listed explicitly (1×3 and 3×1 separately). The order is part of the output. */
  shapes: ShapeWeight[];
  /** Integer percent of pieces kept, drawn per attempt from this inclusive range. */
  keepPercent: [min: number, max: number];
  /** Longest side of a piece; at most 4 (share-code limit). */
  maxSide: number;
  /** Largest piece area. */
  maxArea: number;
  /** Merge repairs allowed per attempt (used by BP-15). */
  maxRepairs: number;
}

const MAX_SIDE = 4;
// OPEN-QUESTION Q5: piece size limits; the default is area 8 within side 4.
const MAX_AREA = 8;
const MAX_REPAIRS = 6;

/**
 * Size-mix profiles per tier (PLAN.md §3.7), calibrated in BP-21 (docs/calibration.md). Because
 * clues count cells, small pieces of equal size are what make a puzzle hard: easy uses the
 * biggest pieces and expert mostly 1×1 and 1×2. Medium kept its initial values. Shapes are listed
 * 1×1 first, then each size as tall (w < h) before wide, so changing the order changes every
 * generated puzzle.
 */
export const PROFILES: Record<Tier, SizeProfile> = {
  easy: {
    shapes: [
      { w: 1, h: 1, weight: 2 },
      { w: 1, h: 2, weight: 5 },
      { w: 2, h: 1, weight: 5 },
      { w: 1, h: 3, weight: 4 },
      { w: 3, h: 1, weight: 4 },
      { w: 1, h: 4, weight: 2 },
      { w: 4, h: 1, weight: 2 },
      { w: 2, h: 2, weight: 3 },
      { w: 2, h: 3, weight: 2 },
      { w: 3, h: 2, weight: 2 },
      { w: 3, h: 3, weight: 1 },
      { w: 2, h: 4, weight: 1 },
      { w: 4, h: 2, weight: 1 },
    ],
    keepPercent: [50, 65],
    maxSide: MAX_SIDE,
    maxArea: MAX_AREA,
    maxRepairs: MAX_REPAIRS,
  },
  medium: {
    shapes: [
      { w: 1, h: 1, weight: 3 },
      { w: 1, h: 2, weight: 6 },
      { w: 2, h: 1, weight: 6 },
      { w: 1, h: 3, weight: 4 },
      { w: 3, h: 1, weight: 4 },
      { w: 1, h: 4, weight: 2 },
      { w: 4, h: 1, weight: 2 },
      { w: 2, h: 2, weight: 3 },
      { w: 2, h: 3, weight: 2 },
      { w: 3, h: 2, weight: 2 },
    ],
    keepPercent: [45, 60],
    maxSide: MAX_SIDE,
    maxArea: MAX_AREA,
    maxRepairs: MAX_REPAIRS,
  },
  hard: {
    shapes: [
      { w: 1, h: 1, weight: 6 },
      { w: 1, h: 2, weight: 6 },
      { w: 2, h: 1, weight: 6 },
      { w: 1, h: 3, weight: 2 },
      { w: 3, h: 1, weight: 2 },
      { w: 1, h: 4, weight: 1 },
      { w: 4, h: 1, weight: 1 },
      { w: 2, h: 2, weight: 1 },
      { w: 2, h: 3, weight: 1 },
      { w: 3, h: 2, weight: 1 },
    ],
    keepPercent: [45, 55],
    maxSide: MAX_SIDE,
    maxArea: MAX_AREA,
    maxRepairs: MAX_REPAIRS,
  },
  expert: {
    shapes: [
      { w: 1, h: 1, weight: 8 },
      { w: 1, h: 2, weight: 5 },
      { w: 2, h: 1, weight: 5 },
      { w: 1, h: 3, weight: 2 },
      { w: 3, h: 1, weight: 2 },
      { w: 1, h: 4, weight: 1 },
      { w: 4, h: 1, weight: 1 },
      { w: 2, h: 2, weight: 1 },
    ],
    keepPercent: [45, 55],
    maxSide: MAX_SIDE,
    maxArea: MAX_AREA,
    maxRepairs: MAX_REPAIRS,
  },
};
