import { describe, expect, it } from 'vitest';

import { EXAMPLE5_CODE, EXAMPLE5_PATH, readExample5Text } from './helpers/puzzleFiles.js';
import { runCli } from './helpers/runCli.js';

describe('balloons decode', () => {
  it('prints puzzle JSON without a solution that matches the example file', async () => {
    const run = await runCli(['decode', EXAMPLE5_CODE]);

    const { solution, meta, ...expected } = JSON.parse(await readExample5Text()) as Record<
      string,
      unknown
    >;
    expect(run.exitCode).toBe(0);
    expect(JSON.parse(run.stdout)).toEqual(expected);
    expect(solution).toBeDefined();
    expect(meta).toBeDefined();
  });

  it('round-trips: encoding the decoded JSON gives the same code', async () => {
    const decoded = await runCli(['decode', '--code', EXAMPLE5_CODE]);

    const encoded = await runCli(['encode', '-'], { stdin: decoded.stdout });

    expect(encoded.stdout).toBe(`${EXAMPLE5_CODE}\n`);
  });

  it('also round-trips the example file through encode and decode', async () => {
    const encoded = await runCli(['encode', EXAMPLE5_PATH]);

    const decoded = await runCli(['decode', encoded.stdout.trim()]);

    expect(JSON.parse(decoded.stdout)).toMatchObject({ size: 5, rowTargets: [3, 4, 2, 1, 4] });
  });

  it('draws the board with piece labels for --format ascii', async () => {
    const run = await runCli(['decode', EXAMPLE5_CODE, '--format', 'ascii']);

    expect(run.exitCode).toBe(0);
    expect(run.stdout).toContain('A');
    expect(run.stdout).toContain('+---+');
    expect(run.stdout.endsWith('\n')).toBe(true);
  });

  it('exits 3 with nothing on stdout for a damaged code', async () => {
    const damaged = `${EXAMPLE5_CODE.slice(0, -1)}A`;

    const run = await runCli(['decode', damaged]);

    expect(run.exitCode).toBe(3);
    expect(run.stdout).toBe('');
  });

  it('exits 3 for a code with trailing data', async () => {
    const run = await runCli(['decode', `${EXAMPLE5_CODE}AAAA`]);

    expect(run.exitCode).toBe(3);
    expect(run.stdout).toBe('');
  });

  it.each([
    ['no code', ['decode']],
    ['two codes', ['decode', EXAMPLE5_CODE, EXAMPLE5_CODE]],
    ['a positional code and --code', ['decode', EXAMPLE5_CODE, '--code', EXAMPLE5_CODE]],
    ['an unknown format', ['decode', EXAMPLE5_CODE, '--format', 'xml']],
  ])('exits 2 for %s', async (_label, args) => {
    const run = await runCli(args);

    expect(run.exitCode).toBe(2);
    expect(run.stdout).toBe('');
  });
});
