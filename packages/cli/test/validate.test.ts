import { describe, expect, it } from 'vitest';

import {
  EXAMPLE5_CODE,
  EXAMPLE5_PATH,
  NOT_UNIQUE_PUZZLE,
  NO_SOLUTION_PUZZLE,
  readExample5Text,
} from './helpers/puzzleFiles.js';
import { runCli } from './helpers/runCli.js';

describe('balloons validate', () => {
  it('accepts the example file (exit 0, text verdict)', async () => {
    const run = await runCli(['validate', EXAMPLE5_PATH]);

    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe('valid: yes (1 solution)\n');
  });

  it('prints versioned JSON for --format json', async () => {
    const run = await runCli(['validate', EXAMPLE5_PATH, '--format', 'json']);

    expect(run.exitCode).toBe(0);
    expect(JSON.parse(run.stdout)).toEqual({ cliOutputVersion: 1, valid: true, solutionCount: 1 });
  });

  it('accepts a puzzle from stdin', async () => {
    const stdin = await readExample5Text();

    const run = await runCli(['validate', '-'], { stdin });

    expect(run.exitCode).toBe(0);
  });

  it('accepts a share code with --code', async () => {
    const run = await runCli(['validate', '--code', EXAMPLE5_CODE]);

    expect(run.exitCode).toBe(0);
  });

  it('exits 4 and reports NOT_UNIQUE when there are 2 or more solutions', async () => {
    const run = await runCli(['validate', '-', '--format', 'json'], {
      stdin: JSON.stringify(NOT_UNIQUE_PUZZLE),
    });

    expect(run.exitCode).toBe(4);
    expect(JSON.parse(run.stdout)).toEqual({
      cliOutputVersion: 1,
      valid: false,
      error: { code: 'NOT_UNIQUE', message: '2+ solutions' },
      solutionCount: 2,
    });
  });

  it('exits 4 and reports NO_SOLUTION when the targets cannot be met', async () => {
    const run = await runCli(['validate', '-', '--format', 'json'], {
      stdin: JSON.stringify(NO_SOLUTION_PUZZLE),
    });

    expect(run.exitCode).toBe(4);
    expect(JSON.parse(run.stdout)).toMatchObject({
      valid: false,
      error: { code: 'NO_SOLUTION' },
      solutionCount: 0,
    });
  });

  it('prints a text verdict next to exit 4', async () => {
    const run = await runCli(['validate', '-'], { stdin: JSON.stringify(NOT_UNIQUE_PUZZLE) });

    expect(run.exitCode).toBe(4);
    expect(run.stdout).toBe('valid: no (2+ solutions)\n');
  });

  it('exits 6 when the solution field contradicts the targets', async () => {
    const puzzle = JSON.parse(await readExample5Text()) as object;

    const run = await runCli(['validate', '-'], {
      stdin: JSON.stringify({ ...puzzle, solution: '00000000000000' }),
    });

    expect(run.exitCode).toBe(6);
    expect(run.stdout).toBe('');
    expect(run.stderr).not.toBe('');
  });

  it.each([
    ['malformed JSON', '{ nope'],
    ['a wrong format name', JSON.stringify({ format: 'other' })],
    [
      'pieces that do not tile the grid',
      JSON.stringify({ ...NOT_UNIQUE_PUZZLE, pieces: NOT_UNIQUE_PUZZLE.pieces.slice(1) }),
    ],
    ['targets out of range', JSON.stringify({ ...NOT_UNIQUE_PUZZLE, rowTargets: [9, 9, 9] })],
    [
      'row and column targets with different totals',
      JSON.stringify({ ...NOT_UNIQUE_PUZZLE, rowTargets: [1, 1, 0] }),
    ],
  ])('exits 3 with nothing on stdout for %s', async (_label, stdin) => {
    const run = await runCli(['validate', '-', '--format', 'json'], { stdin });

    expect(run.exitCode).toBe(3);
    expect(run.stdout).toBe('');
  });

  it('exits 3 for a damaged share code', async () => {
    const run = await runCli(['validate', '--code', 'AQUFEBEAGACANCFCNDIu']);

    expect(run.exitCode).toBe(3);
    expect(run.stdout).toBe('');
  });

  it.each([
    ['no input', ['validate']],
    ['a file and --code together', ['validate', EXAMPLE5_PATH, '--code', EXAMPLE5_CODE]],
    ['an unknown format', ['validate', EXAMPLE5_PATH, '--format', 'xml']],
  ])('exits 2 for %s', async (_label, args) => {
    const run = await runCli(args);

    expect(run.exitCode).toBe(2);
    expect(run.stdout).toBe('');
  });
});
