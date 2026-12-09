import { describe, expect, it } from 'vitest';

import type { Generated, Puzzle, TechniqueId } from '@game/engine';

import {
  formatDuration,
  formatStatsText,
  percentile,
  summarizeSamples,
} from '../src/statsSummary.js';
import type { StatsSample } from '../src/statsSummary.js';

/** Any puzzle: `summarizeSamples` never looks at it. */
const ONE_PIECE_PUZZLE: Puzzle = {
  size: 1,
  pieces: [{ id: 0, row: 0, col: 0, width: 1, height: 1 }],
  rowTargets: [1],
  colTargets: [1],
};

/** A successful sample with made-up generator counters. */
function hit(
  score: number,
  attempts: number,
  techniqueCounts: Partial<Record<TechniqueId, number>>,
): StatsSample {
  const generated: Generated = {
    puzzle: ONE_PIECE_PUZZLE,
    solution: [true],
    seed: 'summary',
    generatorVersion: 1,
    attempts,
    grade: { tier: 'easy', score, maxLevel: 1, techniqueCounts, steps: score },
    debug: {
      uniqueFirstTry: attempts - 1,
      uniqueAfterRepair: 1,
      repairs: 1,
      rejections: {
        searchLimit: 0,
        noMerge: 0,
        repairsExhausted: 0,
        unrated: 1,
        tierMiss: attempts - 2,
        scoreMiss: 0,
      },
    },
  };
  return { timeMs: attempts * 10, attempts, generated };
}

describe('percentile', () => {
  it.each([
    [10, 1],
    [50, 5],
    [51, 6],
    [90, 9],
    [95, 10],
    [100, 10],
    [0, 1],
  ])('takes the nearest rank: p%i of 1..10 is %i', (percent, expected) => {
    const values = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

    expect(percentile(values, percent)).toBe(expected);
  });

  it('throws on an empty list', () => {
    expect(() => percentile([], 50)).toThrow(RangeError);
  });
});

describe('formatDuration', () => {
  it.each([
    [0, '0 ms'],
    [999, '999 ms'],
    [1000, '1.0 s'],
    [3449, '3.4 s'],
  ])('formats %i ms as %s', (timeMs, expected) => {
    expect(formatDuration(timeMs)).toBe(expected);
  });
});

describe('summarizeSamples', () => {
  const samples: StatsSample[] = [
    hit(10, 4, { 'line-saturation': 3 }),
    hit(20, 6, { 'line-saturation': 5, 'pair-overlap': 1 }),
    { timeMs: 900, attempts: 2000 },
  ];

  it('counts failed samples as misses in the hit rate, attempts and time', () => {
    const summary = summarizeSamples(samples);

    expect(summary).toMatchObject({
      samples: 3,
      hits: 2,
      hitRatePercent: 66.7,
      attempts: { p50: 6, p95: 2000, max: 2000 },
      timeMs: { p50: 60, p95: 900, max: 900 },
    });
  });

  it('takes the uniqueness and unrated shares over the attempts of the successful samples', () => {
    const summary = summarizeSamples(samples);

    expect(summary.uniqueFirstTryPercent).toBe(80);
    expect(summary.repairedPercent).toBe(20);
    expect(summary.rejectedUnratedPercent).toBe(20);
    expect(summary.rejections).toMatchObject({ unrated: 2, tierMiss: 6 });
  });

  it('reports scores and technique use of the generated puzzles only', () => {
    const summary = summarizeSamples(samples);

    expect(summary.score).toEqual({ p10: 10, p50: 10, p90: 20 });
    expect(summary.techniqueUsePercent).toEqual({ 'line-saturation': 100, 'pair-overlap': 50 });
  });

  it('has no score spread when nothing was generated', () => {
    const summary = summarizeSamples([{ timeMs: 5, attempts: 1 }]);

    expect(summary.score).toBeNull();
    expect(summary.uniqueFirstTryPercent).toBe(0);
  });

  it('throws on an empty sample list', () => {
    expect(() => summarizeSamples([])).toThrow(RangeError);
  });
});

describe('formatStatsText', () => {
  it('lays the summary out as in PLAN §5', () => {
    const summary = summarizeSamples([
      hit(10, 4, { 'line-saturation': 3 }),
      hit(20, 6, { 'line-saturation': 5, 'pair-overlap': 1 }),
      { timeMs: 1100, attempts: 2000 },
    ]);

    expect(formatStatsText(summary)).toMatchInlineSnapshot(`
      "tier hit rate: 66.7% (2/3)
      attempts:  p50 6   p95 2000   max 2000
      time:      p50 60 ms  p95 1.1 s  max 1.1 s
      uniqueness first-try: 80%   repaired: 20%   rejected unrated: 20%
      score:     p10 10  p50 10  p90 20
      technique use (% of puzzles): saturation 100, pair-overlap 50"
    `);
  });

  it('says so when no puzzle was generated', () => {
    const text = formatStatsText(summarizeSamples([{ timeMs: 5, attempts: 1 }]));

    expect(text).toContain('score:     none (no puzzle generated)');
    expect(text).toContain('technique use (% of puzzles): none');
  });
});
