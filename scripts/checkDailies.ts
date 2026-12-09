// CI guards for the daily puzzle files (BP-22, PLAN.md §7.2). Run from the repo root:
//
//   node --import ./scripts/tsResolveHook.mjs scripts/checkDailies.ts buffer [--today <d>]
//   node --import ./scripts/tsResolveHook.mjs scripts/checkDailies.ts validity
//   node --import ./scripts/tsResolveHook.mjs scripts/checkDailies.ts immutable --base <ref>
//
// Options for every check: --dir <path> (default apps/web/public/daily). `immutable` also takes
// --repo <path> (default: the repo root) and reads --dir relative to it. Exit 0 = ok or skipped,
// 1 = a check failed, 2 = bad command line.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import {
  addDays,
  buildBoard,
  countSolutions,
  dailyParams,
  daysBetween,
  grade,
  isIsoDate,
  parsePuzzleFile,
} from '../packages/engine/src/index.js';
import {
  MANIFEST_FILE_NAME,
  dailyFilePath,
  listDailyDates,
  scanManifest,
} from '../packages/cli/src/dailyManifest.js';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const DEFAULT_DAILY_DIR = 'apps/web/public/daily';
/** PLAN §7.2: CI fails when fewer than this many days after today are pre-generated. */
const MIN_BUFFER_DAYS = 60;
const ISO_DATE_LENGTH = 10;
const EXIT_FAILED = 1;
const EXIT_USAGE = 2;
const CHECKS = ['buffer', 'validity', 'immutable'] as const;
type Check = (typeof CHECKS)[number];

interface Options {
  check: Check;
  dailyDir: string;
  today: string;
  base: string | undefined;
  repo: string;
}

/** What a check found: problems make the script exit 1, a skip reason is printed and exits 0. */
interface Outcome {
  problems: string[];
  skipReason?: string;
}

function usageError(message: string): never {
  console.error(`checkDailies: ${message}`);
  process.exit(EXIT_USAGE);
}

function readOptions(): Options {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      dir: { type: 'string' },
      today: { type: 'string' },
      base: { type: 'string' },
      repo: { type: 'string' },
    },
  });
  const check = CHECKS.find((candidate) => candidate === positionals[0]);
  if (check === undefined) {
    return usageError(`first argument must be one of: ${CHECKS.join(', ')}`);
  }
  const today = values.today ?? new Date().toISOString().slice(0, ISO_DATE_LENGTH);
  if (!isIsoDate(today)) {
    return usageError('--today must be a YYYY-MM-DD date');
  }
  const repo = resolve(values.repo ?? REPO_ROOT);
  return {
    check,
    dailyDir: resolve(repo, values.dir ?? DEFAULT_DAILY_DIR),
    today,
    base: values.base,
    repo,
  };
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8')) as unknown;
}

/** Check 1: the manifest's `last` date is at least `MIN_BUFFER_DAYS` days after today. */
function checkBuffer({ dailyDir, today }: Options): Outcome {
  const manifestPath = resolve(dailyDir, MANIFEST_FILE_NAME);
  if (!existsSync(manifestPath)) {
    return {
      problems: [],
      skipReason: `no ${MANIFEST_FILE_NAME} in ${dailyDir}: no daily files yet (OPEN-QUESTION Q9)`,
    };
  }
  const last = (readJson(manifestPath) as { last?: unknown }).last;
  if (typeof last !== 'string' || !isIsoDate(last)) {
    return { problems: [`${MANIFEST_FILE_NAME} has no valid "last" date`] };
  }
  const bufferDays = daysBetween(today, last);
  if (bufferDays < MIN_BUFFER_DAYS) {
    const needed = addDays(today, MIN_BUFFER_DAYS);
    return {
      problems: [
        `only ${String(bufferDays)} days are pre-generated after ${today} (last: ${last}); need ${needed} or later. Run "pnpm daily:build".`,
      ],
    };
  }
  return { problems: [] };
}

/** Check 2: every daily file parses, is unique, has its scheduled tier and the right date. */
async function checkValidity({ dailyDir }: Options): Promise<Outcome> {
  const dates = await listDailyDates(dailyDir);
  if (dates.length === 0) {
    return { problems: [], skipReason: `no daily files in ${dailyDir}` };
  }
  const problems = dates.flatMap((date) => problemsOfFile(dailyDir, date));
  problems.push(...(await manifestProblems(dailyDir)));
  return { problems };
}

function problemsOfFile(dailyDir: string, date: string): string[] {
  const label = `${date}.json`;
  let json: unknown;
  try {
    json = readJson(dailyFilePath(dailyDir, date));
  } catch {
    return [`${label}: is not valid JSON`];
  }
  const parsed = parsePuzzleFile(json);
  if (!parsed.ok) {
    return [`${label}: does not parse (${parsed.error.code}: ${parsed.error.message})`];
  }
  const board = buildBoard(parsed.value.puzzle);
  const problems: string[] = [];
  const solutions = countSolutions(board, 2);
  if (solutions.count !== 1 || !solutions.exhausted) {
    problems.push(`${label}: expected exactly 1 solution, found ${String(solutions.count)}`);
  }
  const { tier, minScore } = dailyParams(date);
  // Same options as the generator's own grading (generate.ts): only expert may use contradiction.
  const graded = grade(board, { allowContradiction: tier === 'expert' });
  if (graded.tier !== tier) {
    problems.push(`${label}: tier is ${graded.tier}, the schedule says ${tier}`);
  }
  if (minScore !== undefined && graded.score < minScore) {
    problems.push(
      `${label}: score ${String(graded.score)} is below the band minimum ${String(minScore)}`,
    );
  }
  const fileDate = parsed.value.file.meta?.daily?.date;
  if (fileDate !== date) {
    problems.push(`${label}: meta.daily.date is ${String(fileDate)}`);
  }
  return problems;
}

/** The manifest must equal what a scan of the directory gives. */
async function manifestProblems(dailyDir: string): Promise<string[]> {
  const manifestPath = resolve(dailyDir, MANIFEST_FILE_NAME);
  if (!existsSync(manifestPath)) {
    return [`${MANIFEST_FILE_NAME} is missing`];
  }
  const scanned = await scanManifest(dailyDir);
  const isSame = JSON.stringify(readJson(manifestPath)) === JSON.stringify(scanned);
  return isSame ? [] : [`${MANIFEST_FILE_NAME} does not match the files; run "pnpm daily:build"`];
}

/** Check 3: against the PR base, no daily file other than the manifest is modified, deleted or renamed. */
function checkImmutable({ base, repo, dailyDir }: Options): Outcome {
  if (base === undefined) {
    return usageError('immutable needs --base <ref>');
  }
  const pathspec = relative(repo, dailyDir);
  const diff = execFileSync(
    'git',
    ['-C', repo, 'diff', '--name-status', `${base}...HEAD`, '--', pathspec],
    { encoding: 'utf8' },
  );
  const problems = diff
    .split('\n')
    .filter((line) => line.length > 0)
    .map((line) => line.split('\t'))
    .filter(([status, ...paths]) => status !== 'A' && paths.some(isProtectedDailyPath))
    .map(([status, ...paths]) => `${String(status)}\t${paths.join(' -> ')}`);
  return { problems };
}

function isProtectedDailyPath(path: string): boolean {
  return path.endsWith('.json') && !path.endsWith(`/${MANIFEST_FILE_NAME}`);
}

async function runCheck(options: Options): Promise<Outcome> {
  switch (options.check) {
    case 'buffer':
      return checkBuffer(options);
    case 'validity':
      return checkValidity(options);
    case 'immutable':
      return checkImmutable(options);
  }
}

const options = readOptions();
const outcome = await runCheck(options);
if (outcome.skipReason !== undefined) {
  console.log(`${options.check}: skipped, ${outcome.skipReason}`);
} else if (outcome.problems.length === 0) {
  console.log(`${options.check}: ok`);
} else {
  console.error(`${options.check}: FAILED`);
  outcome.problems.forEach((problem) => console.error(`  ${problem}`));
  process.exit(EXIT_FAILED);
}
