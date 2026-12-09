import { describe, expect, it } from 'vitest';

import { EXAMPLE5_CODE } from './helpers/puzzleFiles.js';
import { runCli } from './helpers/runCli.js';

// The interactive loop needs a TTY, which `execFile` cannot give; it is covered by
// playSession.test.ts with a stream double instead (no node-pty: it would be a native dev
// dependency for what a PassThrough stream already proves).
describe('balloons play', () => {
  it('exits 2 with a message when stdin is not a terminal', async () => {
    const run = await runCli(['play', '--code', EXAMPLE5_CODE]);

    expect(run.exitCode).toBe(2);
    expect(run.stdout).toBe('');
    expect(run.stderr).toContain('not a TTY');
  });

  it('is listed in the root help and has its own help', async () => {
    const root = await runCli(['--help']);
    const help = await runCli(['play', '--help']);

    expect(root.stdout).toContain('play');
    expect(help.exitCode).toBe(0);
    expect(help.stdout).toContain('Usage: balloons play');
    expect(help.stdout).toContain('NO_COLOR');
  });

  it('rejects flags it does not know', async () => {
    const run = await runCli(['play', '--format', 'json']);

    expect(run.exitCode).toBe(2);
  });
});
