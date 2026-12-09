/// <reference types="node" />
// The engine test tsconfig has no Node types; this file needs them to spawn fresh processes
// for the cross-process determinism check and to read the opt-in BENCH flag.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  GENERATOR_VERSION,
  PROFILES,
  buildBoard,
  countSolutions,
  generate,
  solveLogically,
} from '../../src/index.js';
import type { GenerateParams, Puzzle, SizeProfile, Tier } from '../../src/index.js';

const ENGINE_ENTRY = fileURLToPath(new URL('../../src/index.ts', import.meta.url));
const TS_RESOLVE_HOOK = fileURLToPath(
  new URL('../../../../scripts/tsResolveHook.mjs', import.meta.url),
);
const SPAWN_TIMEOUT_MS = 30_000;
/** 3×3 expert needs two level-4 steps or a contradiction on a tiny board: practically never. */
const IMPOSSIBLE: GenerateParams = { size: 3, tier: 'expert' };
/**
 * The generator v1 hard profile, pinned so that calibration changes to `PROFILES` don't take away
 * the unrated candidate the `onUnrated` test relies on (seed `unrated-13`, 10×10 hard).
 */
const PINNED_HARD_PROFILE: SizeProfile = {
  shapes: [
    { w: 1, h: 1, weight: 2 },
    { w: 1, h: 2, weight: 5 },
    { w: 2, h: 1, weight: 5 },
    { w: 1, h: 3, weight: 4 },
    { w: 3, h: 1, weight: 4 },
    { w: 1, h: 4, weight: 2 },
    { w: 4, h: 1, weight: 2 },
    { w: 2, h: 2, weight: 4 },
    { w: 2, h: 3, weight: 3 },
    { w: 3, h: 2, weight: 3 },
    { w: 3, h: 3, weight: 1 },
    { w: 2, h: 4, weight: 1 },
    { w: 4, h: 2, weight: 1 },
  ],
  keepPercent: [45, 55],
  maxSide: 4,
  maxArea: 8,
  maxRepairs: 6,
};

function expectErrorCode(result: ReturnType<typeof generate>, code: string): void {
  expect(result.ok ? 'ok' : result.error.code).toBe(code);
}

describe('generate', () => {
  it('returns the puzzle with its seed, attempt count, version and diagnostics', () => {
    const result = generate('fields', { size: 6, tier: 'easy' });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    const { puzzle, solution, grade, attempts, seed, generatorVersion, debug } = result.value;
    expect(puzzle.size).toBe(6);
    expect(solution).toHaveLength(puzzle.pieces.length);
    expect(grade.tier).toBe('easy');
    expect(attempts).toBeGreaterThanOrEqual(1);
    expect(seed).toBe('fields');
    expect(generatorVersion).toBe(GENERATOR_VERSION);
    expect(debug).toBeDefined();
    const rejected = Object.values(debug!.rejections).reduce((sum, count) => sum + count, 0);
    expect(rejected).toBe(attempts - 1);
  });

  it('keeps the score inside the requested band', () => {
    const result = generate('band', { size: 8, tier: 'medium', minScore: 20, maxScore: 30 });

    expect(result.ok).toBe(true);
    expect(result.ok && result.value.grade.score).toBeGreaterThanOrEqual(20);
    expect(result.ok && result.value.grade.score).toBeLessThanOrEqual(30);
  });

  it('accepts a band of a single score (minScore equal to maxScore)', () => {
    const open = generate('single', { size: 6, tier: 'easy' });
    const score = open.ok ? open.value.grade.score : -1;

    const result = generate('single', { size: 6, tier: 'easy', minScore: score, maxScore: score });

    expect(result.ok && result.value.grade.score).toBe(score);
  });

  it('uses a profile override instead of the tier profile', () => {
    const dominoesOnly = {
      ...PROFILES.easy,
      shapes: [
        { w: 1, h: 2, weight: 1 },
        { w: 2, h: 1, weight: 1 },
      ],
      maxRepairs: 0,
    };

    const result = generate('dominoes', { size: 6, tier: 'easy', profile: dominoesOnly });

    expect(result.ok).toBe(true);
    const areas = result.ok
      ? result.value.puzzle.pieces.map((piece) => piece.width * piece.height)
      : [];
    expect(areas.every((area) => area <= 2)).toBe(true);
  });

  describe('determinism', () => {
    it('gives a deep-equal result for the same seed and params', () => {
      const params: GenerateParams = { size: 8, tier: 'hard' };

      expect(generate('same', params)).toEqual(generate('same', params));
    });

    it('gives different puzzles for different seeds', () => {
      const first = generate('one', { size: 8, tier: 'medium' });
      const second = generate('two', { size: 8, tier: 'medium' });

      expect(first.ok && second.ok).toBe(true);
      expect(first.ok && first.value.puzzle).not.toEqual(second.ok && second.value.puzzle);
    });

    it(
      'gives the same result in two fresh Node processes as in this one',
      () => {
        const seed = 'fresh-process';
        const params: GenerateParams = { size: 7, tier: 'hard' };
        const script = [
          `import { generate } from ${JSON.stringify(ENGINE_ENTRY)};`,
          `process.stdout.write(JSON.stringify(generate(${JSON.stringify(seed)}, ${JSON.stringify(params)})));`,
        ].join('\n');
        const runInFreshProcess = (): unknown =>
          JSON.parse(
            execFileSync(
              process.execPath,
              ['--import', TS_RESOLVE_HOOK, '--input-type=module', '-e', script],
              { encoding: 'utf8', timeout: SPAWN_TIMEOUT_MS },
            ),
          );

        const first = runInFreshProcess();
        const second = runInFreshProcess();

        expect(second).toEqual(first);
        expect(first).toEqual(JSON.parse(JSON.stringify(generate(seed, params))));
      },
      SPAWN_TIMEOUT_MS * 2,
    );
  });

  describe('hooks', () => {
    it('stops before the first attempt when shouldAbort is already true', () => {
      const attempts: number[] = [];

      const result = generate('abort', IMPOSSIBLE, {
        shouldAbort: () => true,
        onProgress: (attempt) => attempts.push(attempt),
      });

      expectErrorCode(result, 'ABORTED');
      expect(attempts).toEqual([]);
    });

    it('stops within one attempt of shouldAbort turning true', () => {
      const attempts: number[] = [];
      let checks = 0;

      const result = generate('abort-later', IMPOSSIBLE, {
        shouldAbort: () => ++checks > 3,
        onProgress: (attempt) => attempts.push(attempt),
      });

      expectErrorCode(result, 'ABORTED');
      expect(attempts).toEqual([1, 2, 3]);
    });

    it('reports progress with the 1-based number of every attempt', () => {
      const attempts: number[] = [];

      const result = generate(
        'progress',
        { size: 8, tier: 'medium' },
        {
          onProgress: (attempt) => attempts.push(attempt),
        },
      );

      const used = result.ok ? result.value.attempts : 0;
      expect(attempts).toEqual(Array.from({ length: used }, (_, index) => index + 1));
    });

    it('passes every unrated candidate to onUnrated: unique, but the logical solver gets stuck', () => {
      const unrated: Puzzle[] = [];

      const result = generate(
        'unrated-13',
        { size: 10, tier: 'hard', profile: PINNED_HARD_PROFILE },
        { onUnrated: (puzzle) => unrated.push(puzzle) },
      );

      expect(result.ok).toBe(true);
      expect(unrated.length).toBeGreaterThan(0);
      expect(unrated).toHaveLength(result.ok ? (result.value.debug?.rejections.unrated ?? 0) : -1);
      for (const puzzle of unrated) {
        const board = buildBoard(puzzle);
        expect(countSolutions(board).count).toBe(1);
        expect(solveLogically(board).status).toBe('stuck');
      }
    });
  });

  describe('errors', () => {
    it.each<[string, string, GenerateParams]>([
      ['size below 3', 'x', { size: 2, tier: 'easy' }],
      ['size above 15', 'x', { size: 16, tier: 'easy' }],
      ['a non-integer size', 'x', { size: 5.5, tier: 'easy' }],
      ['an unknown tier', 'x', { size: 6, tier: 'insane' as Tier }],
      ['minScore above maxScore', 'x', { size: 6, tier: 'easy', minScore: 11, maxScore: 10 }],
      ['a non-finite minScore', 'x', { size: 6, tier: 'easy', minScore: Number.NaN }],
      ['maxAttempts of 0', 'x', { size: 6, tier: 'easy', maxAttempts: 0 }],
      ['a fractional maxAttempts', 'x', { size: 6, tier: 'easy', maxAttempts: 1.5 }],
      ['a seed with a space', 'bad seed', { size: 6, tier: 'easy' }],
      ['a 65-character seed', 'x'.repeat(65), { size: 6, tier: 'easy' }],
      [
        'a profile with an empty keep range',
        'x',
        { size: 6, tier: 'easy', profile: { ...PROFILES.easy, keepPercent: [60, 50] } },
      ],
      [
        'a profile with a zero-weight shape',
        'x',
        {
          size: 6,
          tier: 'easy',
          profile: { ...PROFILES.easy, shapes: [{ w: 1, h: 2, weight: 0 }] },
        },
      ],
      [
        'a profile with a negative maxRepairs',
        'x',
        { size: 6, tier: 'easy', profile: { ...PROFILES.easy, maxRepairs: -1 } },
      ],
      // Profiles from a file can be any shape; these used to throw instead of returning an error.
      ['a null profile', 'x', { size: 6, tier: 'easy', profile: null as unknown as SizeProfile }],
      [
        'a profile without keepPercent',
        'x',
        { size: 6, tier: 'easy', profile: withoutField(PROFILES.easy, 'keepPercent') },
      ],
      [
        'a profile with a one-number keepPercent',
        'x',
        {
          size: 6,
          tier: 'easy',
          profile: { ...PROFILES.easy, keepPercent: [50] as unknown as [number, number] },
        },
      ],
      [
        'a profile with a null shape',
        'x',
        {
          size: 6,
          tier: 'easy',
          profile: { ...PROFILES.easy, shapes: [null] as unknown as SizeProfile['shapes'] },
        },
      ],
    ])('rejects %s with BAD_PARAMS', (_name, seed, params) => {
      expectErrorCode(generate(seed, params), 'BAD_PARAMS');
    });

    it('fails with GENERATION_FAILED, the attempt count and the reasons when nothing fits', () => {
      const result = generate('fail', { ...IMPOSSIBLE, maxAttempts: 5 });

      expectErrorCode(result, 'GENERATION_FAILED');
      expect(result.ok ? '' : result.error.message).toMatch(/5 attempts \(.*\d.*\)/);
    });

    it('fails a score band that no puzzle reaches', () => {
      const result = generate('band', { size: 5, tier: 'easy', minScore: 1000, maxAttempts: 3 });

      expectErrorCode(result, 'GENERATION_FAILED');
      expect(result.ok ? '' : result.error.message).toContain('scoreMiss');
    });
  });

  describe('limits', () => {
    it.each<[string, string, GenerateParams]>([
      ['size 3', 'edge', { size: 3, tier: 'easy', maxAttempts: 1 }],
      ['size 15', 'edge', { size: 15, tier: 'easy', maxAttempts: 1 }],
      ['a 64-character seed', 'x'.repeat(64), { size: 5, tier: 'easy', maxAttempts: 1 }],
      ['an empty seed', '', { size: 5, tier: 'easy', maxAttempts: 1 }],
    ])('accepts %s with maxAttempts 1', (_name, seed, params) => {
      const result = generate(seed, params);

      if (result.ok) {
        expect(result.value.attempts).toBe(1);
      } else {
        expect(result.error.code).toBe('GENERATION_FAILED');
        expect(result.error.message).toContain('in 1 attempt (');
      }
    });

    it('makes exactly maxAttempts attempts before failing', () => {
      const attempts: number[] = [];

      generate(
        'count',
        { ...IMPOSSIBLE, maxAttempts: 4 },
        { onProgress: (attempt) => attempts.push(attempt) },
      );

      expect(attempts).toEqual([1, 2, 3, 4]);
    });

    it('generates a 3×3 easy puzzle, the smallest size', () => {
      expect(generate('tiny', { size: 3, tier: 'easy' }).ok).toBe(true);
    });
  });
});

const BENCH_SAMPLES = 100;
/** PLAN §3.10 targets on a laptop; the assertions allow 3× for slower CI machines. */
const BENCH_CASES: { size: number; tier: Tier; p50Ms: number; p95Ms: number }[] = [
  { size: 6, tier: 'easy', p50Ms: 30, p95Ms: 200 },
  { size: 8, tier: 'medium', p50Ms: 100, p95Ms: 500 },
  { size: 10, tier: 'hard', p50Ms: 300, p95Ms: 1500 },
  { size: 12, tier: 'expert', p50Ms: 2000, p95Ms: 8000 },
];
const BENCH_SLACK = 3;
const BENCH_TIMEOUT_MS = 600_000;

function percentile(sortedMs: readonly number[], fraction: number): number {
  return sortedMs[Math.min(sortedMs.length - 1, Math.floor(sortedMs.length * fraction))] ?? 0;
}

describe.skipIf(!process.env.BENCH)('bench: generate', () => {
  it.each(BENCH_CASES)(
    '$size×$size $tier meets PLAN §3.10',
    ({ size, tier, p50Ms, p95Ms }) => {
      const timesMs: number[] = [];
      for (let sample = 1; sample <= BENCH_SAMPLES; sample++) {
        const start = performance.now();
        const result = generate(`bench#${sample}`, { size, tier });
        timesMs.push(performance.now() - start);
        expect(result.ok).toBe(true);
      }
      timesMs.sort((a, b) => a - b);

      const p50 = percentile(timesMs, 0.5);
      const p95 = percentile(timesMs, 0.95);
      console.log(
        `generate ${size}x${size} ${tier}: p50 ${p50.toFixed(1)} ms (target ${p50Ms}), ` +
          `p95 ${p95.toFixed(1)} ms (target ${p95Ms}), max ${percentile(timesMs, 1).toFixed(1)} ms`,
      );
      expect(p50).toBeLessThan(p50Ms * BENCH_SLACK);
      expect(p95).toBeLessThan(p95Ms * BENCH_SLACK);
    },
    BENCH_TIMEOUT_MS,
  );
});

/** A copy of `profile` with one field removed, as a malformed profile file would give. */
function withoutField(profile: SizeProfile, field: keyof SizeProfile): SizeProfile {
  const copy: Partial<SizeProfile> = { ...profile };
  delete copy[field];
  return copy as SizeProfile;
}
