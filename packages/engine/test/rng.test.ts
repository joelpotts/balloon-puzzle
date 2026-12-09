import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { createRng } from '../src/index.js';
import type { Rng } from '../src/index.js';

function drawU32s(rng: Rng, count: number): number[] {
  return Array.from({ length: count }, () => rng.nextU32());
}

describe('createRng', () => {
  it.each(['bad seed', 'é', 'a'.repeat(65), 'x\n'])(
    'rejects the seed %j with a RangeError naming createRng',
    (seed) => {
      expect(() => createRng(seed)).toThrow(RangeError);
      expect(() => createRng(seed)).toThrow(/createRng/);
    },
  );

  it('accepts the empty seed, a 64-character seed and every allowed symbol', () => {
    expect(() => createRng('')).not.toThrow();
    expect(() => createRng('a'.repeat(64))).not.toThrow();
    expect(() => createRng('Az09:_./#-')).not.toThrow();
  });

  it('gives the same sequence for the same seed and a different one for another seed', () => {
    expect(drawU32s(createRng('seed#1'), 8)).toEqual(drawU32s(createRng('seed#1'), 8));
    expect(drawU32s(createRng('seed#1'), 8)).not.toEqual(drawU32s(createRng('seed#2'), 8));
  });
});

describe('Rng.int', () => {
  it('stays in range for n in {1, 2, 3, 7, 2^31, 2^32}', () => {
    const rng = createRng('int-range');
    const sizes = fc.constantFrom(1, 2, 3, 7, 2 ** 31, 2 ** 32);

    fc.assert(
      fc.property(sizes, (size) => {
        const value = rng.int(size);
        return Number.isInteger(value) && value >= 0 && value < size;
      }),
      { seed: 3, numRuns: 500 },
    );
  });

  it('always returns 0 for n = 1', () => {
    const rng = createRng('one');

    expect(Array.from({ length: 20 }, () => rng.int(1))).toEqual(Array<number>(20).fill(0));
  });

  it('returns the raw output for n = 2^32', () => {
    const rng = createRng('full-range');
    const reference = createRng('full-range');

    const fromInt = Array.from({ length: 5 }, () => rng.int(2 ** 32));

    expect(fromInt).toEqual(drawU32s(reference, 5));
  });

  it.each([0, -1, 1.5, 2 ** 32 + 1, Number.NaN])('rejects maxExclusive %s', (size) => {
    expect(() => createRng('x').int(size)).toThrow(RangeError);
  });

  it('redraws raw values at or above the rejection limit instead of wrapping them', () => {
    // n = 3 * 2^30 gives limit = 3 * 2^30, so a quarter of raw outputs must be redrawn.
    const size = 3 * 2 ** 30;
    const rng = createRng('reject');
    const reference = createRng('reject');

    for (let i = 0; i < 200; i++) {
      let raw = reference.nextU32();
      while (raw >= size) {
        raw = reference.nextU32();
      }
      expect(rng.int(size)).toBe(raw);
    }
  });

  it('passes a loose chi-square check for int(6) over 60,000 draws', () => {
    const rng = createRng('chi-square');
    const counts = Array<number>(6).fill(0);
    const draws = 60000;

    for (let i = 0; i < draws; i++) {
      counts[rng.int(6)]! += 1;
    }

    const expected = draws / 6;
    const chiSquare = counts.reduce((sum, count) => sum + (count - expected) ** 2 / expected, 0);
    // 5 degrees of freedom: the 99.99th percentile is about 25.7, so 30 is loose but still meaningful.
    expect(chiSquare).toBeLessThan(30);
  });
});

describe('Rng.pick', () => {
  it('throws on an empty array', () => {
    expect(() => createRng('p').pick([])).toThrow(RangeError);
  });

  it('returns elements of the array, eventually every one of them', () => {
    const rng = createRng('pick');
    const seen = new Set<string>();

    for (let i = 0; i < 200; i++) {
      seen.add(rng.pick(['a', 'b', 'c']));
    }

    expect([...seen].sort()).toEqual(['a', 'b', 'c']);
  });
});

describe('Rng.weighted', () => {
  it('never picks an item with weight 0', () => {
    const rng = createRng('weights');
    const options = [
      { item: 'never-first', weight: 0 },
      { item: 'yes', weight: 3 },
      { item: 'never-middle', weight: 0 },
      { item: 'also', weight: 1 },
      { item: 'never-last', weight: 0 },
    ];

    const picked = new Set(Array.from({ length: 1000 }, () => rng.weighted(options)));

    expect([...picked].sort()).toEqual(['also', 'yes']);
  });

  it('follows the weights roughly', () => {
    const rng = createRng('ratio');
    const options = [
      { item: 1, weight: 9 },
      { item: 0, weight: 1 },
    ];
    let heavy = 0;

    for (let i = 0; i < 10000; i++) {
      heavy += rng.weighted(options);
    }

    expect(heavy).toBeGreaterThan(8800);
    expect(heavy).toBeLessThan(9200);
  });

  it.each([
    ['a non-integer weight', [{ item: 'a', weight: 1.5 }]],
    [
      'a negative weight',
      [
        { item: 'a', weight: -1 },
        { item: 'b', weight: 3 },
      ],
    ],
    ['a total of zero', [{ item: 'a', weight: 0 }]],
    ['no entries', []],
  ])('throws for %s', (_name, options) => {
    expect(() => createRng('w').weighted(options)).toThrow(RangeError);
  });
});

describe('Rng.shuffle', () => {
  it('permutes in place and returns the same array', () => {
    const rng = createRng('shuffle');
    const items = [1, 2, 3, 4, 5, 6, 7, 8];

    const result = rng.shuffle(items);

    expect(result).toBe(items);
    expect([...items].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('handles empty and single-element arrays', () => {
    const rng = createRng('tiny');

    expect(rng.shuffle([])).toEqual([]);
    expect(rng.shuffle([9])).toEqual([9]);
  });

  it('is deterministic for a seed', () => {
    const shuffled = (): number[] => createRng('same').shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);

    expect(shuffled()).toEqual(shuffled());
  });
});

describe('Rng.fork', () => {
  it('is deterministic and equals createRng(seed + "/" + label)', () => {
    expect(drawU32s(createRng('parent').fork('x'), 8)).toEqual(drawU32s(createRng('parent/x'), 8));
  });

  it("does not change the parent's next output", () => {
    const parent = createRng('parent');
    const untouched = createRng('parent');

    parent.fork('x').nextU32();
    parent.fork('y');

    expect(parent.nextU32()).toBe(untouched.nextU32());
  });

  it('gives different streams for different labels', () => {
    const parent = createRng('parent');

    expect(parent.fork('x').nextU32()).not.toBe(parent.fork('y').nextU32());
  });

  it('rejects a label with characters outside the seed alphabet', () => {
    expect(() => createRng('parent').fork('bad label')).toThrow(RangeError);
  });

  it('forks a 64-character seed even though the derived seed is longer', () => {
    const longSeed = 'x'.repeat(64);

    const forked = createRng(longSeed).fork('attempt#2000').fork('tiling');

    expect(forked.nextU32()).toBe(
      createRng(longSeed).fork('attempt#2000').fork('tiling').nextU32(),
    );
  });
});
