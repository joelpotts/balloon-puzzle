import { describe, expect, it } from 'vitest';

import { EXAMPLE5_CODE, EXAMPLE5_PATH, NOT_UNIQUE_PUZZLE } from './helpers/puzzleFiles.js';
import { runCli } from './helpers/runCli.js';

const EXAMPLE5_STEPS_TEXT = `unique: yes (1 solution)
solution (keep): B C E H K M N
 1. saturation     row 4      pop J
 2. saturation     col 3      keep B H M
 3. saturation     col 2      pop G
 4. pair-overlap   rows 2,3   keep C; pop I
 5. saturation     row 1      pop A D
 6. saturation     row 4      keep K
 7. saturation     col 5      pop F
 8. saturation     row 2      keep E
 9. saturation     col 1      pop L
10. saturation     row 5      keep N
grade: medium (score 15, max level 3)
`;

describe('balloons solve', () => {
  it('prints the example log exactly with --steps in text format', async () => {
    const run = await runCli(['solve', '--code', EXAMPLE5_CODE, '--format', 'text', '--steps']);

    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(EXAMPLE5_STEPS_TEXT);
  });

  it('leaves the step lines out without --steps', async () => {
    const run = await runCli(['solve', EXAMPLE5_PATH]);

    expect(run.stdout).toBe(
      'unique: yes (1 solution)\nsolution (keep): B C E H K M N\ngrade: medium (score 15, max level 3)\n',
    );
  });

  it('prints versioned JSON with 1-based line names and lettered pieces', async () => {
    const run = await runCli(['solve', '--code', EXAMPLE5_CODE, '--format', 'json', '--steps']);
    const report = JSON.parse(run.stdout) as { steps: unknown[] } & Record<string, unknown>;

    expect(run.exitCode).toBe(0);
    expect(report).toMatchObject({
      cliOutputVersion: 1,
      unique: true,
      solutionCount: 1,
      solution: '01101001001011',
      logical: 'solved',
      grade: { tier: 'medium', score: 15, maxLevel: 3, steps: 10 },
    });
    expect(report.steps).toHaveLength(10);
    expect(report.steps[0]).toEqual({
      technique: 'line-saturation',
      level: 1,
      lines: ['row 4'],
      decisions: [{ piece: 'J', value: 'removed' }],
    });
  });

  it('leaves steps out of the JSON without --steps', async () => {
    const run = await runCli(['solve', EXAMPLE5_PATH, '--format', 'json']);

    expect(JSON.parse(run.stdout)).not.toHaveProperty('steps');
  });

  it('exits 4 with a verdict on stdout when the puzzle is not unique', async () => {
    const run = await runCli(['solve', '-', '--format', 'json'], {
      stdin: JSON.stringify(NOT_UNIQUE_PUZZLE),
    });

    expect(run.exitCode).toBe(4);
    expect(JSON.parse(run.stdout)).toEqual({
      cliOutputVersion: 1,
      unique: false,
      solutionCount: 2,
    });
  });

  it('exits 2 when no input is given', async () => {
    const run = await runCli(['solve']);

    expect(run.exitCode).toBe(2);
  });
});
