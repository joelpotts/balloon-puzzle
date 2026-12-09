import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { GENERATOR_VERSION } from '@game/engine';

import { runCli } from './helpers/runCli.js';

const SMALL = ['--size', '6', '--difficulty', 'easy'];

describe('balloons generate', () => {
  it('is byte-identical across two runs with the same seed', async () => {
    const first = await runCli(['generate', '--seed', 'x', ...SMALL]);
    const second = await runCli(['generate', '--seed', 'x', ...SMALL]);

    expect(first.exitCode).toBe(0);
    expect(second.stdout).toBe(first.stdout);
  });

  it('writes the puzzle file with full meta', async () => {
    const run = await runCli(['generate', '--seed', 'x', ...SMALL]);
    const file = JSON.parse(run.stdout) as { meta: Record<string, unknown>; solution: string };

    expect(file.meta).toMatchObject({
      seed: 'x',
      generatorVersion: GENERATOR_VERSION,
      tier: 'easy',
    });
    expect(file.meta).toHaveProperty('id');
    expect(file.meta).toHaveProperty('score');
    expect(file.meta).toHaveProperty('maxLevel');
    expect(file.meta).toHaveProperty('techniques');
    expect(file.solution).toMatch(/^[01]+$/u);
  });

  it('gives 3 distinct puzzles with --count 3', async () => {
    const run = await runCli([
      'generate',
      '--seed',
      'x',
      '--count',
      '3',
      '--format',
      'code',
      ...SMALL,
    ]);
    const codes = run.stdout.trim().split('\n');

    expect(codes).toHaveLength(3);
    expect(new Set(codes).size).toBe(3);
  });

  it('prints a JSON array for --count > 1 and one object per line for jsonl', async () => {
    const array = await runCli(['generate', '--seed', 'x', '--count', '2', ...SMALL]);
    const lines = await runCli([
      'generate',
      '--seed',
      'x',
      '--count',
      '2',
      '--format',
      'jsonl',
      ...SMALL,
    ]);

    expect(JSON.parse(array.stdout)).toHaveLength(2);
    expect(lines.stdout.trim().split('\n')).toHaveLength(2);
  });

  it('draws the board with a header and the code for --format ascii', async () => {
    const run = await runCli(['generate', '--seed', 'x', '--format', 'ascii', ...SMALL]);
    const [header] = run.stdout.split('\n');

    expect(header).toMatch(
      new RegExp(
        `^seed: x {2}generator: v${GENERATOR_VERSION} {2}tier: easy {2}score: \\d+ {2}attempts: \\d+$`,
        'u',
      ),
    );
    expect(run.stdout).toMatch(/\ncode: \S+\n$/u);
  });

  it('prints a random seed to stderr when none is given', async () => {
    const run = await runCli(['generate', ...SMALL, '--format', 'code']);

    expect(run.exitCode).toBe(0);
    expect(run.stderr).toMatch(/seed: [A-Za-z0-9_-]+\n/u);
  });

  it('feeds every generated puzzle through validate', async () => {
    const generated = await runCli(['generate', '--seed', 'pipe', '--count', '2', ...SMALL]);
    const [first] = JSON.parse(generated.stdout) as unknown[];
    const codes = await runCli(['generate', '--seed', 'pipe', '--format', 'code', ...SMALL]);

    const validatedFile = await runCli(['validate', '-'], { stdin: JSON.stringify(first) });
    const validatedCode = await runCli(['validate', '--code', codes.stdout.trim()]);

    expect(validatedFile.exitCode).toBe(0);
    expect(validatedCode.exitCode).toBe(0);
  });

  it('writes <code>.json files with --out and prints their paths', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'balloons-out-'));

    const run = await runCli(['generate', '--seed', 'x', '--count', '2', '--out', dir, ...SMALL]);
    const files = await readdir(dir);

    expect(run.exitCode).toBe(0);
    expect(files).toHaveLength(2);
    expect(run.stdout.trim().split('\n').sort()).toEqual(
      files.map((name) => join(dir, name)).sort(),
    );
    expect(JSON.parse(await readFile(join(dir, files[0] ?? ''), 'utf8'))).toHaveProperty('format');
  });

  it('exits 5 with a JSON error when no attempt succeeds', async () => {
    const run = await runCli([
      'generate',
      '--size',
      '5',
      '--difficulty',
      'expert',
      '--seed',
      'x',
      '--max-attempts',
      '1',
    ]);

    expect(run.exitCode).toBe(5);
    expect(JSON.parse(run.stdout)).toMatchObject({
      cliOutputVersion: 1,
      error: { code: 'GENERATION_FAILED' },
    });
  });

  it.each([
    ['a missing --size', ['--difficulty', 'easy']],
    ['a missing --difficulty', ['--size', '6']],
    ['an unknown difficulty', ['--size', '6', '--difficulty', 'wild']],
    ['a size that is not a number', ['--size', 'six', '--difficulty', 'easy']],
    ['a size outside 3..15', ['--size', '99', '--difficulty', 'easy']],
    ['a count of 0', [...SMALL, '--count', '0']],
    ['a seed too long for --count', [...SMALL, '--count', '2', '--seed', 'a'.repeat(63)]],
  ])('exits 2 for %s', async (_name, args) => {
    const run = await runCli(['generate', ...args]);

    expect(run.exitCode).toBe(2);
  });
});
