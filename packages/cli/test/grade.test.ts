import { describe, expect, it } from 'vitest';

import { EXAMPLE5_CODE, EXAMPLE5_PATH } from './helpers/puzzleFiles.js';
import { runCli } from './helpers/runCli.js';

describe('balloons grade', () => {
  it('prints the example grade as JSON', async () => {
    const run = await runCli(['grade', EXAMPLE5_PATH, '--format', 'json']);

    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(
      '{"cliOutputVersion":1,"tier":"medium","score":15,"maxLevel":3,"steps":10,"techniqueCounts":{"line-saturation":9,"pair-overlap":1}}\n',
    );
  });

  it('prints a one-line grade as text by default', async () => {
    const run = await runCli(['grade', '--code', EXAMPLE5_CODE]);

    expect(run.stdout).toBe('grade: medium (score 15, max level 3)\n');
  });

  it('exits 3 for a share code that does not decode', async () => {
    const run = await runCli(['grade', '--code', 'nonsense']);

    expect(run.exitCode).toBe(3);
  });
});
