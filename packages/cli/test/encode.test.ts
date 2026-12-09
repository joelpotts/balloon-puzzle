import { describe, expect, it } from 'vitest';

import { MAX_PUZZLE_JSON_BYTES } from '@game/engine';

import {
  EXAMPLE5_CODE,
  EXAMPLE5_PATH,
  padToBytes,
  readExample5Text,
  writeTempFile,
} from './helpers/puzzleFiles.js';
import { runCli } from './helpers/runCli.js';

describe('balloons encode', () => {
  it('prints the share code of the example puzzle file and a newline', async () => {
    const run = await runCli(['encode', EXAMPLE5_PATH]);

    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(`${EXAMPLE5_CODE}\n`);
  });

  it('reads the puzzle from stdin when the input is "-"', async () => {
    const stdin = await readExample5Text();

    const run = await runCli(['encode', '-'], { stdin });

    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(`${EXAMPLE5_CODE}\n`);
  });

  it('exits 3 with nothing on stdout for malformed JSON', async () => {
    const run = await runCli(['encode', '-'], { stdin: '{ not json' });

    expect(run.exitCode).toBe(3);
    expect(run.stdout).toBe('');
    expect(run.stderr).not.toBe('');
  });

  it('exits 3 for a file that does not exist', async () => {
    const run = await runCli(['encode', '/no/such/balloons-file.json']);

    expect(run.exitCode).toBe(3);
    expect(run.stdout).toBe('');
  });

  it('exits 3, not 6, when the solution contradicts the targets', async () => {
    const puzzle: unknown = JSON.parse(await readExample5Text());
    const broken = JSON.stringify({ ...(puzzle as object), solution: '0000000000' });

    const run = await runCli(['encode', '-'], { stdin: broken });

    expect(run.exitCode).toBe(3);
    expect(run.stdout).toBe('');
  });

  it('exits 2 when no input is given', async () => {
    const run = await runCli(['encode']);

    expect(run.exitCode).toBe(2);
    expect(run.stdout).toBe('');
  });

  it('exits 2 for --code, which encode does not take', async () => {
    const run = await runCli(['encode', '--code', EXAMPLE5_CODE]);

    expect(run.exitCode).toBe(2);
    expect(run.stdout).toBe('');
  });

  describe('input size limit', () => {
    it.each([
      ['exactly at the limit', MAX_PUZZLE_JSON_BYTES, 0],
      ['one byte over the limit', MAX_PUZZLE_JSON_BYTES + 1, 3],
    ])('handles a file %s', async (_label, byteCount, expectedExit) => {
      const path = await writeTempFile(padToBytes(await readExample5Text(), byteCount));

      const run = await runCli(['encode', path]);

      expect(run.exitCode).toBe(expectedExit);
      expect(run.stdout).toBe(expectedExit === 0 ? `${EXAMPLE5_CODE}\n` : '');
    });

    it.each([
      ['exactly at the limit', MAX_PUZZLE_JSON_BYTES, 0],
      ['one byte over the limit', MAX_PUZZLE_JSON_BYTES + 1, 3],
    ])('handles stdin %s', async (_label, byteCount, expectedExit) => {
      const stdin = padToBytes(await readExample5Text(), byteCount);

      const run = await runCli(['encode', '-'], { stdin });

      expect(run.exitCode).toBe(expectedExit);
      expect(run.stdout).toBe(expectedExit === 0 ? `${EXAMPLE5_CODE}\n` : '');
    });
  });
});
