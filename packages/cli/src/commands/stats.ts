import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';

import {
  ENGINE_VERSION,
  GENERATOR_VERSION,
  Mark,
  buildBoard,
  encodeCode,
  generate,
  solveLogically,
  toAscii,
  toPuzzleFile,
} from '@game/engine';
import type { GenerateParams, Marks, Puzzle, Result, SizeProfile } from '@game/engine';

import { chooseFormat } from '../args.js';
import type { CommandArgs } from '../args.js';
import type { Command } from '../command.js';
import {
  ExitCode,
  USAGE_ERROR_CODE,
  exitCodeForGenerateError,
  exitCodeForInputError,
} from '../exitCodes.js';
import { readOptionalInteger, readRequiredInteger, readTier } from '../flagValues.js';
import {
  clearProgress,
  readJsonFile,
  writeError,
  writeJson,
  writeProgress,
  writeText,
} from '../io.js';
import { formatStatsText, summarizeSamples } from '../statsSummary.js';
import type { StatsSample } from '../statsSummary.js';
import { fail, ok } from '../util/result.js';

const FORMATS = ['text', 'json'] as const;
type Format = (typeof FORMATS)[number];
const CLI_OUTPUT_VERSION = 1;
const DEFAULT_SEED = 'bench';
/** The engine's default, used as the attempt count of a failed sample. */
const JSON_INDENT = 2;
/** One character per piece in a stuck dump: still undecided, kept, removed. */
const MARK_CHARS: Readonly<Record<Mark, string>> = {
  [Mark.UNKNOWN]: '?',
  [Mark.KEPT]: '1',
  [Mark.REMOVED]: '0',
};

/** Everything `stats` needs after the flags are checked. */
interface StatsRequest {
  params: GenerateParams;
  seed: string;
  sampleCount: number;
  format: Format;
  dumpStuckDir: string | undefined;
  profilePath: string | undefined;
}

/** A unique candidate the logical solver could not finish, and where it came from. */
/** Unrated candidates seen so far; the puzzles themselves are kept only for `--dump-stuck`. */
interface StuckLog {
  count: number;
  candidates: StuckCandidate[] | undefined;
}

interface StuckCandidate {
  puzzle: Puzzle;
  seed: string;
  attempt: number;
}

/**
 * `balloons stats`: generates `--samples` puzzles with seeds `<seed>#1..k` and reports hit rate,
 * attempts, wall time, uniqueness, scores and technique use (PLAN.md §5). Used to calibrate the
 * generator (BP-21, docs/calibration.md).
 */
export const statsCommand: Command = {
  name: 'stats',
  summary: 'Measure the generator for one size and difficulty (calibration).',
  usage: [
    'stats --size <n> --difficulty <easy|medium|hard|expert> --samples <k> [--seed <s>]',
    '      [--format text|json] [--dump-stuck <dir>] [--profile <file.json>]',
    '      [--min-score n] [--max-score n] [--max-attempts n]',
  ],
  details: [
    '  --samples <k>      Number of puzzles; the seeds are <seed>#1 ... <seed>#k.',
    `  --seed <s>         Default "${DEFAULT_SEED}".`,
    '  --format text      Summary as in PLAN.md section 5 (default).',
    '  --format json      The same numbers as JSON; only the time fields vary between runs.',
    '  --dump-stuck <dir> Write each unique candidate the logical solver could not finish:',
    '                     <code>.json (puzzle file, meta.stuck has the marks) and <code>.txt.',
    '  --profile <file>   Use this size profile (JSON) instead of the tier default.',
    '  Percentages of first-try, repaired and unrated are of all attempts of the successful',
    '  samples. Failed samples count in the hit rate, attempts and time.',
  ],
  allowedFlags: [
    'size',
    'difficulty',
    'samples',
    'seed',
    'format',
    'dump-stuck',
    'profile',
    'min-score',
    'max-score',
    'max-attempts',
  ],
  async run(args) {
    const request = readRequest(args);
    if (!request.ok) {
      writeError(request.error.message);
      return ExitCode.USAGE;
    }
    const profile = await readProfile(request.value.profilePath);
    if (!profile.ok) {
      writeError(profile.error.message);
      return exitCodeForInputError(profile.error.code, { isValidate: false });
    }
    const params = profile.value
      ? { ...request.value.params, profile: profile.value }
      : request.value.params;
    return runStats({ ...request.value, params });
  },
};

function readRequest(args: CommandArgs): Result<StatsRequest> {
  const format = chooseFormat(args.format, FORMATS, 'text');
  if (!format.ok) {
    return format;
  }
  const tier = readTier(args.difficulty);
  if (!tier.ok) {
    return tier;
  }
  const size = readRequiredInteger('--size', args.size);
  if (!size.ok) {
    return size;
  }
  const sampleCount = readRequiredInteger('--samples', args.samples);
  if (!sampleCount.ok) {
    return sampleCount;
  }
  if (sampleCount.value < 1) {
    return fail(USAGE_ERROR_CODE, '--samples must be at least 1.');
  }
  if (args.positionals.length > 0) {
    return fail(USAGE_ERROR_CODE, 'stats takes no input file.');
  }
  const band = readBandFlags(args);
  if (!band.ok) {
    return band;
  }
  return ok({
    params: { size: size.value, tier: tier.value, ...band.value },
    seed: args.seed ?? DEFAULT_SEED,
    sampleCount: sampleCount.value,
    format: format.value,
    dumpStuckDir: args.dumpStuck,
    profilePath: args.profile,
  });
}

/** The optional `--min-score`, `--max-score` and `--max-attempts` flags as generate params. */
function readBandFlags(args: CommandArgs): Result<Partial<GenerateParams>> {
  const flags = [
    { name: 'minScore', result: readOptionalInteger('--min-score', args.minScore) },
    { name: 'maxScore', result: readOptionalInteger('--max-score', args.maxScore) },
    { name: 'maxAttempts', result: readOptionalInteger('--max-attempts', args.maxAttempts) },
  ] as const;
  const params: Partial<GenerateParams> = {};
  for (const { name, result } of flags) {
    if (!result.ok) {
      return result;
    }
    if (result.value !== undefined) {
      params[name] = result.value;
    }
  }
  return ok(params);
}

/**
 * Reads a `--profile` file. Its fields are checked by `generate`, which answers `BAD_PARAMS`
 * with a `profile.*` path for anything it cannot use.
 */
async function readProfile(path: string | undefined): Promise<Result<SizeProfile | undefined>> {
  if (path === undefined) {
    return ok(undefined);
  }
  const json = await readJsonFile(path);
  return json.ok ? ok(json.value as SizeProfile) : json;
}

async function runStats(request: StatsRequest): Promise<ExitCode> {
  const samples: StatsSample[] = [];
  const stuck: StuckLog = {
    count: 0,
    candidates: request.dumpStuckDir === undefined ? undefined : [],
  };
  for (let index = 1; index <= request.sampleCount; index++) {
    const seed = `${request.seed}#${String(index)}`;
    const measured = measureSample(seed, request, stuck);
    if (!measured.ok) {
      clearProgress();
      writeError(`${measured.error.code}: ${measured.error.message}`);
      return exitCodeForGenerateError(measured.error.code);
    }
    samples.push(measured.value);
  }
  clearProgress();
  if (request.dumpStuckDir !== undefined && stuck.candidates !== undefined) {
    const written = await dumpStuck(request.dumpStuckDir, stuck.candidates);
    writeError(`wrote ${String(written)} stuck candidates to ${request.dumpStuckDir}`);
  }
  printSummary(request, samples, stuck.count);
  return ExitCode.OK;
}

/** Runs one `generate` call and times it. A `GENERATION_FAILED` sample is a miss, not an error. */
function measureSample(seed: string, request: StatsRequest, stuck: StuckLog): Result<StatsSample> {
  let attempt = 0;
  const startedAt = performance.now();
  const result = generate(seed, request.params, {
    onProgress: (current) => {
      attempt = current;
      writeProgress(`sample ${seed} attempt ${String(current)}`);
    },
    onUnrated: (puzzle) => {
      stuck.count++;
      stuck.candidates?.push({ puzzle, seed, attempt });
    },
  });
  const timeMs = performance.now() - startedAt;
  if (result.ok) {
    return ok({ timeMs, attempts: result.value.attempts, generated: result.value });
  }
  if (result.error.code === 'GENERATION_FAILED') {
    // `onProgress` runs once per attempt, so `attempt` is how many were made.
    return ok({ timeMs, attempts: attempt });
  }
  return result;
}

function printSummary(
  request: StatsRequest,
  samples: readonly StatsSample[],
  stuckCount: number,
): void {
  const summary = summarizeSamples(samples);
  if (request.format === 'text') {
    writeText(formatStatsText(summary));
    return;
  }
  const { size, tier, minScore, maxScore, maxAttempts } = request.params;
  writeJson({
    cliOutputVersion: CLI_OUTPUT_VERSION,
    generatorVersion: GENERATOR_VERSION,
    size,
    tier,
    seed: request.seed,
    ...(minScore !== undefined ? { minScore } : {}),
    ...(maxScore !== undefined ? { maxScore } : {}),
    ...(maxAttempts !== undefined ? { maxAttempts } : {}),
    hasCustomProfile: request.params.profile !== undefined,
    ...summary,
    stuckCandidates: stuckCount,
  });
}

/**
 * Writes `<code>.json` (puzzle file with the stuck marks in `meta.stuck`) and `<code>.txt` per
 * distinct candidate (the same puzzle can come up twice) and returns how many it wrote.
 */
async function dumpStuck(dir: string, stuck: readonly StuckCandidate[]): Promise<number> {
  await mkdir(dir, { recursive: true });
  const written = new Set<string>();
  for (const candidate of stuck) {
    const code = encodeCode(candidate.puzzle);
    if (written.has(code)) {
      continue;
    }
    written.add(code);
    const board = buildBoard(candidate.puzzle);
    // PLAN.md §4: stuck states of the default (T1–T5) solver are the material for new techniques.
    const { marks, steps } = solveLogically(board);
    const file = toPuzzleFile({
      puzzle: candidate.puzzle,
      meta: {
        id: code,
        seed: candidate.seed,
        generatorVersion: GENERATOR_VERSION,
        engineVersion: ENGINE_VERSION,
        stuck: { attempt: candidate.attempt, steps: steps.length, marks: marksText(marks) },
      },
    });
    await writeFile(join(dir, `${code}.json`), `${JSON.stringify(file, null, JSON_INDENT)}\n`);
    await writeFile(join(dir, `${code}.txt`), stuckDrawing(candidate, code, marks));
  }
  return written.size;
}

function marksText(marks: Marks): string {
  return marks.map((mark) => MARK_CHARS[mark]).join('');
}

/** The piece labels, then the stuck marks: `toAscii` shows labels or kept marks in a corner, not both. */
function stuckDrawing(candidate: StuckCandidate, code: string, marks: Marks): string {
  const board = buildBoard(candidate.puzzle);
  return `${[
    `seed: ${candidate.seed}  attempt: ${String(candidate.attempt)}  code: ${code}`,
    toAscii(board, { labels: true }),
    '',
    'stuck marks (o = kept, . = removed, blank = undecided):',
    toAscii(board, { marks }),
  ].join('\n')}\n`;
}
