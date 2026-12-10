import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { DAILY_EPOCH, GENERATOR_VERSION, addDays, dailyNumber } from '@game/engine';

import { runCli } from './helpers/runCli.js';

/** Monday, Tuesday and Wednesday: the fastest weekdays (6x6 easy, 7x7 easy, 7x7 medium). */
const MONDAY = '2027-01-04';
const WEDNESDAY = '2027-01-06';

interface DailyFileJson {
  size: number;
  solution: string;
  meta: {
    id: string;
    seed: string;
    generatorVersion: number;
    tier: string;
    daily: { date: string; number: number; weekday: number };
  };
}

function makeOutDir(): Promise<string> {
  return mkdtemp(join(tmpdir(), 'balloons-daily-'));
}

function dailyPath(outDir: string, date: string): string {
  return join(outDir, date.slice(0, 4), `${date}.json`);
}

describe('balloons daily', () => {
  it('prints one puzzle file for a single date, with meta.daily', async () => {
    const run = await runCli(['daily', '--date', MONDAY]);
    const file = JSON.parse(run.stdout) as DailyFileJson;

    expect(run.exitCode).toBe(0);
    expect(file.size).toBe(6);
    expect(file.solution).toMatch(/^[01]+$/u);
    expect(file.meta).toMatchObject({
      seed: `daily:${MONDAY}`,
      generatorVersion: GENERATOR_VERSION,
      tier: 'easy',
      daily: { date: MONDAY, number: dailyNumber(MONDAY), weekday: 1 },
    });
    expect(file.meta.id).toMatch(/^[A-Za-z0-9_-]+$/u);
  });

  it('prints a JSON array for a range', async () => {
    const run = await runCli(['daily', '--from', MONDAY, '--to', WEDNESDAY]);
    const files = JSON.parse(run.stdout) as DailyFileJson[];

    expect(files.map((file) => file.meta.daily.date)).toEqual([MONDAY, '2027-01-05', WEDNESDAY]);
    expect(files.map((file) => file.meta.daily.weekday)).toEqual([1, 2, 3]);
    expect(files.map((file) => file.meta.tier)).toEqual(['easy', 'easy', 'medium']);
  });

  it('is byte-identical across two runs', async () => {
    const first = await runCli(['daily', '--date', WEDNESDAY]);
    const second = await runCli(['daily', '--date', WEDNESDAY]);

    expect(second.stdout).toBe(first.stdout);
  });

  it('writes <dir>/YYYY/YYYY-MM-DD.json as pretty JSON and logs a line per date', async () => {
    const outDir = await makeOutDir();

    const run = await runCli(['daily', '--from', MONDAY, '--to', WEDNESDAY, '--out', outDir]);
    const text = await readFile(dailyPath(outDir, MONDAY), 'utf8');

    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe('');
    expect(text.endsWith('}\n')).toBe(true);
    expect(text).toContain('\n  "format"');
    expect(run.stderr.trimEnd().split('\n')).toEqual([
      expect.stringMatching(/^2027-01-04 Mon {3}6x6 easy {3}score \d+ {2}ok \(\d+ ms\)$/u),
      expect.stringMatching(/^2027-01-05 Tue {3}7x7 easy {3}score \d+ {2}ok \(\d+ ms\)$/u),
      expect.stringMatching(/^2027-01-06 Wed {3}7x7 medium score \d+ {2}ok \(\d+ ms\)$/u),
      `wrote 3 files, skipped 0 existing, generatorVersion ${String(GENERATOR_VERSION)}`,
    ]);
  });

  it('matches the stdout output of the same date', async () => {
    const outDir = await makeOutDir();

    await runCli(['daily', '--date', MONDAY, '--out', outDir]);
    const printed = await runCli(['daily', '--date', MONDAY]);
    const written = await readFile(dailyPath(outDir, MONDAY), 'utf8');

    expect(JSON.parse(written)).toEqual(JSON.parse(printed.stdout));
  });

  it('never overwrites an existing file without --force', async () => {
    const outDir = await makeOutDir();
    await runCli(['daily', '--from', MONDAY, '--to', WEDNESDAY, '--out', outDir]);
    await writeFile(dailyPath(outDir, MONDAY), 'edited by hand\n');

    const run = await runCli(['daily', '--from', MONDAY, '--to', WEDNESDAY, '--out', outDir]);

    expect(run.exitCode).toBe(0);
    expect(await readFile(dailyPath(outDir, MONDAY), 'utf8')).toBe('edited by hand\n');
    expect(run.stderr).toContain(`wrote 0 files, skipped 3 existing`);
  });

  it('fills only the missing dates of a range', async () => {
    const outDir = await makeOutDir();
    await runCli(['daily', '--date', MONDAY, '--out', outDir]);

    const run = await runCli(['daily', '--from', MONDAY, '--to', '2027-01-05', '--out', outDir]);

    expect(run.stderr).toContain('wrote 1 files, skipped 1 existing');
  });

  it('overwrites an existing file with --force', async () => {
    const outDir = await makeOutDir();
    await runCli(['daily', '--date', MONDAY, '--out', outDir]);
    await writeFile(dailyPath(outDir, MONDAY), 'edited by hand\n');

    const run = await runCli(['daily', '--date', MONDAY, '--out', outDir, '--force']);

    expect(run.exitCode).toBe(0);
    const file = JSON.parse(await readFile(dailyPath(outDir, MONDAY), 'utf8')) as DailyFileJson;
    expect(file.meta.daily.date).toBe(MONDAY);
  });

  it('writes no manifest', async () => {
    const outDir = await makeOutDir();

    await runCli(['daily', '--date', MONDAY, '--out', outDir]);

    await expect(readFile(join(outDir, 'manifest.json'), 'utf8')).rejects.toThrow();
  });

  it('numbers DAILY_EPOCH as 1', async () => {
    const run = await runCli(['daily', '--date', DAILY_EPOCH]);
    const file = JSON.parse(run.stdout) as DailyFileJson;

    expect(file.meta.daily.number).toBe(1);
  });

  it('prints the ascii format with a daily title, the board and the code', async () => {
    const run = await runCli(['daily', '--date', MONDAY, '--format', 'ascii']);
    const lines = run.stdout.split('\n');

    expect(run.exitCode).toBe(0);
    expect(lines[0]).toBe(`daily #${String(dailyNumber(MONDAY))}  2027-01-04 Mon`);
    expect(lines[1]).toMatch(/^seed: daily:2027-01-04 {2}generator: v\d+ {2}tier: easy/u);
    expect(run.stdout).toContain('+---+');
    expect(run.stdout).toMatch(/\ncode: \S+\n$/u);
  });

  it.each([
    ['no date at all', []],
    ['--date with --from', ['--date', MONDAY, '--from', MONDAY, '--to', WEDNESDAY]],
    ['--from without --to', ['--from', MONDAY]],
    ['--from after --to', ['--from', WEDNESDAY, '--to', MONDAY]],
    ['a date that does not exist', ['--date', '2027-02-30']],
    ['a date in the wrong format', ['--date', '4-1-2027']],
    ['a date before the first daily', ['--date', addDays(DAILY_EPOCH, -1)]],
    ['an unknown format', ['--date', MONDAY, '--format', 'code']],
    ['a stray file argument', ['--date', MONDAY, 'puzzle.json']],
  ])('exits 2 for %s', async (_name, flags) => {
    const run = await runCli(['daily', ...flags]);

    expect(run.exitCode).toBe(2);
    expect(run.stdout).toBe('');
  });
});
