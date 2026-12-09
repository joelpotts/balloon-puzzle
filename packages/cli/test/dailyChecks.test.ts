import { execFile, execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { addDays } from '@game/engine';

/** A week of real daily files (2027-01-01 .. 2027-01-07) made by `balloons daily`, used only by tests. */
const FIXTURE_DIR = fileURLToPath(new URL('./fixtures/daily', import.meta.url));
const REPO_ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const HOOK_PATH = join(REPO_ROOT, 'scripts/tsResolveHook.mjs');
const CHECK_SCRIPT = join(REPO_ROOT, 'scripts/checkDailies.ts');
const BUILD_SCRIPT = join(REPO_ROOT, 'scripts/dailyBuild.ts');
const SCRIPT_TIMEOUT_MS = 60_000;
const BUFFER_DAYS = 60;
const TODAY = '2026-12-09';
const MONDAY = '2027-01-04';
const WEDNESDAY = '2027-01-06';

interface ScriptRun {
  exitCode: number;
  stdout: string;
  stderr: string;
}

/** Runs a dev script from `scripts/` the way the package scripts do (TypeScript via the resolve hook). */
function runScript(script: string, args: readonly string[]): Promise<ScriptRun> {
  const nodeArgs = ['--import', HOOK_PATH, script, ...args];
  return new Promise((resolve, reject) => {
    execFile(
      process.execPath,
      nodeArgs,
      { cwd: REPO_ROOT, timeout: SCRIPT_TIMEOUT_MS },
      (error, stdout, stderr) => {
        if (error && typeof error.code !== 'number') {
          reject(new Error(`Could not run the script: ${error.message}`));
          return;
        }
        resolve({ exitCode: typeof error?.code === 'number' ? error.code : 0, stdout, stderr });
      },
    );
  });
}

function runCheck(check: string, args: readonly string[]): Promise<ScriptRun> {
  return runScript(CHECK_SCRIPT, [check, ...args]);
}

function dailyPath(dir: string, date: string): string {
  return join(dir, date.slice(0, 4), `${date}.json`);
}

/** A temporary copy of the fixture daily directory that a test may damage. */
async function copyFixtures(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'balloons-dailies-'));
  await cp(FIXTURE_DIR, dir, { recursive: true });
  return dir;
}

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, 'utf8')) as Record<string, unknown>;
}

describe('checkDailies buffer', () => {
  it('skips with a message when there is no manifest yet', async () => {
    const emptyDir = await mkdtemp(join(tmpdir(), 'balloons-dailies-'));

    const run = await runCheck('buffer', ['--dir', emptyDir, '--today', TODAY]);

    expect(run.exitCode).toBe(0);
    expect(run.stdout).toContain('skipped');
  });

  it('passes when the last date is exactly 60 days after today', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'balloons-dailies-'));
    await writeFile(
      join(dir, 'manifest.json'),
      JSON.stringify({ last: addDays(TODAY, BUFFER_DAYS) }),
    );

    const run = await runCheck('buffer', ['--dir', dir, '--today', TODAY]);

    expect(run.exitCode).toBe(0);
    expect(run.stdout).toContain('ok');
  });

  it('fails when the last date is 59 days after today', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'balloons-dailies-'));
    await writeFile(
      join(dir, 'manifest.json'),
      JSON.stringify({ last: addDays(TODAY, BUFFER_DAYS - 1) }),
    );

    const run = await runCheck('buffer', ['--dir', dir, '--today', TODAY]);

    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain('only 59 days');
  });

  it('fails when the manifest has no valid last date', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'balloons-dailies-'));
    await writeFile(join(dir, 'manifest.json'), '{}');

    const run = await runCheck('buffer', ['--dir', dir, '--today', TODAY]);

    expect(run.exitCode).toBe(1);
  });
});

describe('checkDailies validity', () => {
  it('passes for the fixture week, one day of every weekday', async () => {
    const run = await runCheck('validity', ['--dir', FIXTURE_DIR]);

    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe('validity: ok\n');
  });

  it('skips when there are no daily files', async () => {
    const emptyDir = await mkdtemp(join(tmpdir(), 'balloons-dailies-'));

    const run = await runCheck('validity', ['--dir', emptyDir]);

    expect(run.exitCode).toBe(0);
    expect(run.stdout).toContain('skipped');
  });

  it('fails for a file with one target edited', async () => {
    const dir = await copyFixtures();
    const path = dailyPath(dir, MONDAY);
    const file = await readJson(path);
    const rowTargets = file.rowTargets as number[];
    rowTargets[0] = (rowTargets[0] ?? 0) + 1;
    await writeFile(path, JSON.stringify(file));

    const run = await runCheck('validity', ['--dir', dir]);

    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(`${MONDAY}.json`);
  });

  it('fails for a puzzle that has more than one solution', async () => {
    const dir = await copyFixtures();
    const path = dailyPath(dir, MONDAY);
    const file = await readJson(path);
    // One 1x1 piece per cell and one target per line leaves many permutation solutions.
    const size = file.size as number;
    file.pieces = Array.from({ length: size * size }, (_, index) => [
      Math.floor(index / size),
      index % size,
      1,
      1,
    ]);
    file.rowTargets = Array.from({ length: size }, () => 1);
    file.colTargets = Array.from({ length: size }, () => 1);
    delete file.solution;
    await writeFile(path, JSON.stringify(file));

    const run = await runCheck('validity', ['--dir', dir]);

    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain('expected exactly 1 solution');
  });

  it('fails when the grade tier is not the scheduled tier', async () => {
    const dir = await copyFixtures();
    // The Wednesday puzzle (7x7 medium) under Monday's name: wrong tier and wrong date.
    await cp(dailyPath(dir, WEDNESDAY), dailyPath(dir, MONDAY));

    const run = await runCheck('validity', ['--dir', dir]);

    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(`${MONDAY}.json: tier is medium, the schedule says easy`);
  });

  it('fails when meta.daily.date does not match the file name', async () => {
    const dir = await copyFixtures();
    const path = dailyPath(dir, MONDAY);
    const file = await readJson(path);
    const meta = file.meta as { daily: { date: string } };
    meta.daily.date = '2027-01-05';
    await writeFile(path, JSON.stringify(file));

    const run = await runCheck('validity', ['--dir', dir]);

    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain('meta.daily.date is 2027-01-05');
  });

  it('fails when a file is not valid JSON', async () => {
    const dir = await copyFixtures();
    await writeFile(dailyPath(dir, MONDAY), '{ nope');

    const run = await runCheck('validity', ['--dir', dir]);

    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain('is not valid JSON');
  });

  it('fails when the manifest is missing or does not match the files', async () => {
    const dir = await copyFixtures();
    await writeFile(join(dir, 'manifest.json'), JSON.stringify({ first: 'x', last: 'y' }));
    const mismatch = await runCheck('validity', ['--dir', dir]);
    await rm(join(dir, 'manifest.json'));
    const missing = await runCheck('validity', ['--dir', dir]);

    expect(mismatch.exitCode).toBe(1);
    expect(mismatch.stderr).toContain('does not match the files');
    expect(missing.exitCode).toBe(1);
    expect(missing.stderr).toContain('manifest.json is missing');
  });
});

describe('checkDailies immutable', () => {
  const DAILY_SUBDIR = 'apps/web/public/daily';

  /** A temporary git repo whose `main` holds the fixture dailies, with a `pr` branch checked out. */
  async function makeRepo(): Promise<string> {
    const repo = await mkdtemp(join(tmpdir(), 'balloons-repo-'));
    await mkdir(dirname(join(repo, DAILY_SUBDIR)), { recursive: true });
    await cp(FIXTURE_DIR, join(repo, DAILY_SUBDIR), { recursive: true });
    git(repo, 'init', '-b', 'main');
    commitAll(repo, 'base');
    git(repo, 'checkout', '-b', 'pr');
    return repo;
  }

  function git(repo: string, ...args: string[]): void {
    execFileSync('git', ['-C', repo, '-c', 'commit.gpgsign=false', ...args], {
      stdio: 'ignore',
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: 'test',
        GIT_AUTHOR_EMAIL: 'test@example.com',
        GIT_COMMITTER_NAME: 'test',
        GIT_COMMITTER_EMAIL: 'test@example.com',
      },
    });
  }

  function commitAll(repo: string, message: string): void {
    git(repo, 'add', '-A');
    git(repo, 'commit', '-m', message);
  }

  function runImmutable(repo: string): Promise<ScriptRun> {
    return runCheck('immutable', ['--repo', repo, '--base', 'main']);
  }

  it('passes when a PR only adds files and rewrites the manifest', async () => {
    const repo = await makeRepo();
    await writeFile(join(repo, DAILY_SUBDIR, 'manifest.json'), '{"changed":true}\n');
    await mkdir(join(repo, DAILY_SUBDIR, '2028'), { recursive: true });
    await writeFile(join(repo, DAILY_SUBDIR, '2028', '2028-01-01.json'), '{}\n');
    commitAll(repo, 'add a day');

    const run = await runImmutable(repo);

    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe('immutable: ok\n');
  });

  it('fails when a PR modifies an existing daily file', async () => {
    const repo = await makeRepo();
    await writeFile(dailyPath(join(repo, DAILY_SUBDIR), MONDAY), '{}\n');
    commitAll(repo, 'edit a day');

    const run = await runImmutable(repo);

    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(`M\t${DAILY_SUBDIR}/2027/${MONDAY}.json`);
  });

  it('fails when a PR deletes an existing daily file', async () => {
    const repo = await makeRepo();
    await rm(dailyPath(join(repo, DAILY_SUBDIR), MONDAY));
    commitAll(repo, 'delete a day');

    const run = await runImmutable(repo);

    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(`D\t${DAILY_SUBDIR}/2027/${MONDAY}.json`);
  });

  it('fails when a PR renames an existing daily file', async () => {
    const repo = await makeRepo();
    const from = dailyPath(join(repo, DAILY_SUBDIR), MONDAY);
    await cp(from, join(repo, DAILY_SUBDIR, '2027', '2027-02-01.json'));
    await rm(from);
    commitAll(repo, 'rename a day');

    const run = await runImmutable(repo);

    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain('R');
  });

  it('ignores changes outside the daily directory', async () => {
    const repo = await makeRepo();
    await writeFile(join(repo, 'README.md'), 'hello\n');
    commitAll(repo, 'docs');

    const run = await runImmutable(repo);

    expect(run.exitCode).toBe(0);
  });

  it('exits 2 without a base ref', async () => {
    const run = await runCheck('immutable', ['--repo', await makeRepo()]);

    expect(run.exitCode).toBe(2);
  });
});

describe('daily:build', () => {
  it('tops up missing days and writes nothing the second time', async () => {
    const dir = await copyFixtures();
    await rm(dailyPath(dir, '2027-01-07'));
    // Today 2027-01-04 with 3 days ahead wants everything up to 2027-01-07.
    const args = ['--dir', dir, '--today', MONDAY, '--ahead', '3'];

    const first = await runScript(BUILD_SCRIPT, args);
    const second = await runScript(BUILD_SCRIPT, args);

    expect(first.exitCode).toBe(0);
    expect(first.stderr).toContain('wrote 1 files, skipped 0 existing');
    expect(second.exitCode).toBe(0);
    expect(second.stdout).toContain('up to date');
    expect(second.stderr).toBe('');
    expect((await runCheck('validity', ['--dir', dir])).exitCode).toBe(0);
  });
});
