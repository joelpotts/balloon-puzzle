/// <reference types="node" />
// The engine test tsconfig has no Node types; this file needs them only for the opt-in bench.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  PROFILES,
  buildBoard,
  createRng,
  randomTiling,
  toAscii,
  validatePuzzle,
} from '../../src/index.js';
import type { Piece, Tier } from '../../src/index.js';

const TIERS: Tier[] = ['easy', 'medium', 'hard', 'expert'];
const GOLDEN_SIZE = 8;

function withDummyTargets(size: number, pieces: Piece[]): unknown {
  const zeros = new Array<number>(size).fill(0);
  return { size, pieces, rowTargets: zeros, colTargets: zeros };
}

function goldenTiling(tier: Tier): string {
  const pieces = randomTiling(GOLDEN_SIZE, PROFILES[tier], createRng(`tiling-golden-${tier}`));
  const board = buildBoard({
    size: GOLDEN_SIZE,
    pieces,
    rowTargets: new Array<number>(GOLDEN_SIZE).fill(0),
    colTargets: new Array<number>(GOLDEN_SIZE).fill(0),
  });
  return toAscii(board, { targets: false });
}

describe('randomTiling', () => {
  it.each(TIERS)('gives a valid tiling within the %s profile limits', (tier) => {
    const profile = PROFILES[tier];
    const property = fc.property(
      fc.integer({ min: 3, max: 15 }),
      fc.string({ unit: fc.constantFrom(...'abcdefgh012345'), maxLength: 12 }),
      (size, seed) => {
        const pieces = randomTiling(size, profile, createRng(seed));

        expect(validatePuzzle(withDummyTargets(size, pieces)).ok).toBe(true);
        for (const piece of pieces) {
          expect(Math.max(piece.width, piece.height)).toBeLessThanOrEqual(profile.maxSide);
          expect(piece.width * piece.height).toBeLessThanOrEqual(profile.maxArea);
        }
      },
    );

    fc.assert(property, { seed: 14, numRuns: 100 });
  });

  it('gives the same tiling for the same seed and profile', () => {
    const first = randomTiling(10, PROFILES.hard, createRng('same'));
    const second = randomTiling(10, PROFILES.hard, createRng('same'));

    expect(second).toEqual(first);
  });

  it('places a 1×1 when no shape fits', () => {
    const tallOnly = { ...PROFILES.easy, shapes: [{ w: 1, h: 4, weight: 1 }] };

    const pieces = randomTiling(3, tallOnly, createRng('tiny'));

    expect(pieces).toHaveLength(9);
    expect(pieces.every((piece) => piece.width === 1 && piece.height === 1)).toBe(true);
  });

  it('skips shapes beyond maxSide or maxArea', () => {
    const capped = { ...PROFILES.expert, maxSide: 2, maxArea: 3 };

    const pieces = randomTiling(9, capped, createRng('capped'));

    expect(pieces.every((piece) => piece.width <= 2 && piece.height <= 2)).toBe(true);
    expect(pieces.every((piece) => piece.width * piece.height <= 3)).toBe(true);
  });
});

describe('PROFILES', () => {
  it('lists each non-square shape in both orientations with equal weight', () => {
    for (const tier of TIERS) {
      for (const { w, h, weight } of PROFILES[tier].shapes) {
        const twin = PROFILES[tier].shapes.find((other) => other.w === h && other.h === w);

        expect(twin?.weight).toBe(weight);
        expect(weight).toBeGreaterThan(0);
      }
    }
  });
});

describe('tiling goldens (8×8)', () => {
  it('easy', () => {
    expect(goldenTiling('easy')).toMatchInlineSnapshot(`
      "    +---+---+---+---+---+---+---+---+
          |           |   |   |       |   |
          +   +   +   +   +---+---+---+   +
          |           |   |   |       |   |
          +---+---+---+   +   +---+---+   +
          |   |       |   |   |   |   |   |
          +   +   +   +---+---+   +   +---+
          |   |       |   |   |   |   |   |
          +   +   +   +   +   +---+---+   +
          |   |       |   |   |   |   |   |
          +---+---+---+---+---+---+---+   +
          |   |           |       |   |   |
          +   +   +   +   +   +   +   +---+
          |   |           |       |   |   |
          +---+---+---+---+---+---+---+   +
          |       |           |       |   |
          +---+---+---+---+---+---+---+---+"
    `);
  });

  it('medium', () => {
    expect(goldenTiling('medium')).toMatchInlineSnapshot(`
      "    +---+---+---+---+---+---+---+---+
          |   |   |   |   |       |   |   |
          +   +---+   +   +   +   +   +   +
          |   |   |   |   |       |   |   |
          +   +   +   +   +   +   +---+   +
          |   |   |   |   |       |   |   |
          +---+   +---+---+---+---+---+---+
          |   |   |               |       |
          +   +---+---+---+---+---+---+---+
          |   |   |       |   |       |   |
          +   +   +   +   +   +---+---+   +
          |   |   |       |   |       |   |
          +---+---+---+---+---+   +   +   +
          |       |   |   |   |       |   |
          +   +   +   +---+   +---+---+---+
          |       |   |   |   |           |
          +---+---+---+---+---+---+---+---+"
    `);
  });

  it('hard', () => {
    expect(goldenTiling('hard')).toMatchInlineSnapshot(`
      "    +---+---+---+---+---+---+---+---+
          |       |   |               |   |
          +---+---+   +---+---+---+---+   +
          |       |   |           |   |   |
          +   +   +   +---+---+---+   +   +
          |       |   |       |   |   |   |
          +---+---+---+   +   +   +   +---+
          |       |   |       |   |   |   |
          +   +   +   +---+---+---+   +---+
          |       |   |           |   |   |
          +   +   +---+---+---+---+---+   +
          |       |           |       |   |
          +---+---+---+---+---+   +   +   +
          |       |   |   |   |       |   |
          +   +   +   +---+   +---+---+   +
          |       |   |   |   |       |   |
          +---+---+---+---+---+---+---+---+"
    `);
  });

  it('expert', () => {
    expect(goldenTiling('expert')).toMatchInlineSnapshot(`
      "    +---+---+---+---+---+---+---+---+
          |   |   |       |               |
          +   +   +   +   +   +   +   +   +
          |   |   |       |               |
          +---+   +   +   +---+---+---+---+
          |   |   |       |   |           |
          +   +   +---+---+   +---+---+---+
          |   |   |   |   |   |   |       |
          +   +---+   +   +---+   +---+---+
          |   |   |   |   |   |   |       |
          +---+   +---+   +   +   +   +   +
          |   |   |   |   |   |   |       |
          +   +---+   +---+---+   +---+---+
          |   |   |   |       |   |       |
          +   +   +---+   +   +---+---+---+
          |   |   |   |       |   |       |
          +---+---+---+---+---+---+---+---+"
    `);
  });
});

describe('size distribution report', () => {
  it('reports the fraction of 1×1 cells for easy 10×10 (no assertion on the value)', () => {
    const size = 10;
    const runs = 200;
    let singleCells = 0;
    for (let run = 0; run < runs; run++) {
      const pieces = randomTiling(size, PROFILES.easy, createRng(`distribution-${run}`));
      singleCells += pieces.filter((piece) => piece.width === 1 && piece.height === 1).length;
    }

    const fraction = singleCells / (runs * size * size);

    console.log(`easy 10x10: ${(fraction * 100).toFixed(1)}% of cells are 1x1 pieces`);
    expect(fraction).toBeGreaterThan(0);
    expect(fraction).toBeLessThan(1);
  });
});

const BENCH_SIZE = 12;
const BENCH_ITERATIONS = 2000;
const BENCH_BUDGET_MS = 1;

describe.skipIf(!process.env.BENCH)('bench: randomTiling on 12×12', () => {
  it('times a 12×12 tiling for every profile', () => {
    for (const tier of TIERS) {
      const rng = createRng(`bench-${tier}`);
      let pieceCount = 0;

      const start = performance.now();
      for (let iteration = 0; iteration < BENCH_ITERATIONS; iteration++) {
        pieceCount += randomTiling(BENCH_SIZE, PROFILES[tier], rng).length;
      }
      const meanMs = (performance.now() - start) / BENCH_ITERATIONS;

      console.log(`randomTiling 12x12 ${tier}: ${meanMs.toFixed(4)} ms per call (target < 1 ms)`);
      expect(pieceCount).toBeGreaterThan(0);
      expect(meanMs).toBeLessThan(BENCH_BUDGET_MS);
    }
  });
});
