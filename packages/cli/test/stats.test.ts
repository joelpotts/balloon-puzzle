import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { GENERATOR_VERSION } from '@game/engine';

import { runCli } from './helpers/runCli.js';
import { writeTempFile } from './helpers/puzzleFiles.js';

const SMALL = ['--size', '6', '--difficulty', 'easy', '--samples', '3'];
/** The generator v1 hard profile; 6×6 hard with it meets an unrated candidate in 5 samples. */
const HARD_PROFILE_V1_PATH = fileURLToPath(
  new URL('./fixtures/hardProfileV1.json', import.meta.url),
);

/** Top-level fields of `stats --format json`, in output order. */
const STATS_JSON_KEYS = [
  'cliOutputVersion',
  'generatorVersion',
  'size',
  'tier',
  'seed',
  'hasCustomProfile',
  'samples',
  'hits',
  'hitRatePercent',
  'attempts',
  'timeMs',
  'uniqueFirstTryPercent',
  'repairedPercent',
  'rejectedUnratedPercent',
  'rejections',
  'score',
  'techniqueUsePercent',
  'stuckCandidates',
];

interface StatsJson {
  timeMs?: unknown;
  stuckCandidates: number;
  [key: string]: unknown;
}

function parseStats(stdout: string): StatsJson {
  return JSON.parse(stdout) as StatsJson;
}

describe('balloons stats', () => {
  it('prints the PLAN §5 text summary', async () => {
    const run = await runCli(['stats', '--seed', 's', ...SMALL]);

    expect(run.exitCode).toBe(0);
    expect(run.stdout.trimEnd().split('\n')).toEqual([
      'tier hit rate: 100.0% (3/3)',
      expect.stringMatching(/^attempts: {2}p50 \d+ {3}p95 \d+ {3}max \d+$/u),
      expect.stringMatching(/^time: {6}p50 \d+ ms {2}p95 \d+ ms {2}max \d+ ms$/u),
      expect.stringMatching(
        /^uniqueness first-try: \d+% {3}repaired: \d+% {3}rejected unrated: \d+%$/u,
      ),
      expect.stringMatching(/^score: {5}p10 \d+ {2}p50 \d+ {2}p90 \d+$/u),
      expect.stringMatching(/^technique use \(% of puzzles\): .*saturation 100/u),
    ]);
  });

  it('prints every field as JSON', async () => {
    const run = await runCli(['stats', '--seed', 's', '--format', 'json', ...SMALL]);
    const stats = parseStats(run.stdout);

    expect(run.exitCode).toBe(0);
    expect(stats).toMatchObject({
      cliOutputVersion: 1,
      generatorVersion: GENERATOR_VERSION,
      size: 6,
      tier: 'easy',
      seed: 's',
      hasCustomProfile: false,
      samples: 3,
      hits: 3,
      hitRatePercent: 100,
      techniqueUsePercent: { 'line-saturation': 100 },
      stuckCandidates: 0,
    });
    expect(Object.keys(stats)).toEqual(STATS_JSON_KEYS);
    expect(Object.keys(stats.attempts as object)).toEqual(['p50', 'p95', 'max']);
    expect(Object.keys(stats.timeMs as object)).toEqual(['p50', 'p95', 'max']);
    expect(Object.keys(stats.score as object)).toEqual(['p10', 'p50', 'p90']);
  });

  it('gives the same numbers for the same seed, apart from the time fields', async () => {
    const args = ['stats', '--seed', 'again', '--format', 'json', ...SMALL];

    const first = parseStats((await runCli(args)).stdout);
    const second = parseStats((await runCli(args)).stdout);
    delete first.timeMs;
    delete second.timeMs;

    expect(second).toEqual(first);
  });

  it('uses the seeds <seed>#1..k, the same as generate --count', async () => {
    const stats = parseStats(
      (await runCli(['stats', '--seed', 'x', '--format', 'json', ...SMALL])).stdout,
    );
    const generated = await runCli([
      'generate',
      '--seed',
      'x',
      '--count',
      '3',
      '--size',
      '6',
      '--difficulty',
      'easy',
    ]);
    const files = JSON.parse(generated.stdout) as { meta: { score: number } }[];
    const scores = files.map((file) => file.meta.score).sort((a, b) => a - b);

    expect(stats.score).toEqual({ p10: scores[0], p50: scores[1], p90: scores[2] });
  });

  it('counts failed samples as misses instead of stopping', async () => {
    const run = await runCli([
      'stats',
      '--size',
      '5',
      '--difficulty',
      'expert',
      '--samples',
      '2',
      '--max-attempts',
      '1',
      '--format',
      'json',
    ]);

    expect(run.exitCode).toBe(0);
    expect(parseStats(run.stdout)).toMatchObject({
      hits: 0,
      hitRatePercent: 0,
      attempts: { p50: 1, max: 1 },
      score: null,
      maxAttempts: 1,
    });
  });

  it('writes a puzzle file and a drawing for every stuck candidate with --dump-stuck', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'balloons-stuck-'));

    const run = await runCli([
      'stats',
      '--size',
      '6',
      '--difficulty',
      'hard',
      '--samples',
      '5',
      '--profile',
      HARD_PROFILE_V1_PATH,
      '--format',
      'json',
      '--dump-stuck',
      dir,
    ]);
    const stats = parseStats(run.stdout);
    const names = (await readdir(dir)).sort();
    const jsonName = names.find((name) => name.endsWith('.json')) ?? '';
    const file = JSON.parse(await readFile(join(dir, jsonName), 'utf8')) as {
      pieces: unknown[];
      meta: { stuck: { marks: string } };
    };

    expect(run.exitCode).toBe(0);
    expect(stats).toMatchObject({ hasCustomProfile: true });
    expect(stats.stuckCandidates).toBeGreaterThan(0);
    // One .json and one .txt per distinct puzzle; the same candidate can come up more than once.
    const jsonCount = names.filter((name) => name.endsWith('.json')).length;
    expect(names).toHaveLength(jsonCount * 2);
    expect(jsonCount).toBeGreaterThan(0);
    expect(jsonCount).toBeLessThanOrEqual(stats.stuckCandidates);
    expect(run.stderr).toContain(`wrote ${String(jsonCount)} stuck candidates`);
    expect(file.meta.stuck.marks).toMatch(/^[01?]+$/u);
    expect(file.meta.stuck.marks).toContain('?');
    expect(file.meta.stuck.marks).toHaveLength(file.pieces.length);
    const validated = await runCli(['validate', join(dir, jsonName)]);
    expect(validated.exitCode).toBe(0);
  });

  it('says which flag is wrong: --samples 0 or an input file', async () => {
    const zero = await runCli(['stats', '--size', '5', '--difficulty', 'easy', '--samples', '0']);
    const withFile = await runCli(['stats', ...SMALL, 'puzzle.json']);

    expect(zero.exitCode).toBe(2);
    expect(zero.stderr).toContain('--samples must be at least 1.');
    expect(withFile.exitCode).toBe(2);
    expect(withFile.stderr).toContain('stats takes no input file.');
  });

  it('exits 2 for a profile that generate rejects', async () => {
    const path = await writeTempFile(JSON.stringify({ shapes: [], keepPercent: [60, 50] }));

    const run = await runCli(['stats', ...SMALL, '--profile', path]);

    expect(run.exitCode).toBe(2);
    expect(run.stderr).toContain('BAD_PARAMS');
  });

  it.each([
    ['an unreadable profile file', ['--profile', '/nonexistent/profile.json']],
    ['a profile file that is not JSON', ['--profile', 'NOT_JSON']],
  ])('exits 3 for %s', async (_name, extra) => {
    const notJson = await writeTempFile('{ not json');
    const args = extra.map((value) => (value === 'NOT_JSON' ? notJson : value));

    const run = await runCli(['stats', ...SMALL, ...args]);

    expect(run.exitCode).toBe(3);
  });

  it.each([
    ['a missing --samples', ['--size', '6', '--difficulty', 'easy']],
    ['--samples 0', ['--size', '6', '--difficulty', 'easy', '--samples', '0']],
    ['a missing --size', ['--difficulty', 'easy', '--samples', '1']],
    ['an unknown format', [...SMALL, '--format', 'csv']],
    ['an input file', [...SMALL, 'puzzle.json']],
    ['a flag of another command', [...SMALL, '--count', '2']],
  ])('exits 2 for %s', async (_name, args) => {
    const run = await runCli(['stats', ...args]);

    expect(run.exitCode).toBe(2);
  });
});
