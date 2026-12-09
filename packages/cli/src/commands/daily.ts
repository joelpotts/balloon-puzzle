import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import {
  DAILY_EPOCH,
  GENERATOR_VERSION,
  addDays,
  dailyNumber,
  dailyParams,
  dailySeed,
  daysBetween,
  generate,
  isIsoDate,
  weekdayOf,
} from '@game/engine';
import type { GenerateParams, Result } from '@game/engine';

import { chooseFormat } from '../args.js';
import type { CommandArgs } from '../args.js';
import type { Command } from '../command.js';
import { MANIFEST_FILE_NAME, dailyFilePath, manifestText, scanManifest } from '../dailyManifest.js';
import { ExitCode, USAGE_ERROR_CODE, exitCodeForGenerateError } from '../exitCodes.js';
import { clearProgress, writeError, writeLog, writeProgress, writeText } from '../io.js';
import { asciiBlock, produce } from '../produce.js';
import type { Produced } from '../produce.js';
import { fail, ok } from '../util/result.js';

const FORMATS = ['json', 'ascii'] as const;
type Format = (typeof FORMATS)[number];
const JSON_INDENT = 2;
const WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const ISO_DATE_LENGTH = 10;
/** Width of the longest size text, `10x10`, so the progress columns line up. */
const SIZE_TEXT_WIDTH = 5;
const TIER_TEXT_WIDTH = 6;

/** Everything `daily` needs after the flags are checked. */
interface DailyRequest {
  dates: string[];
  outDir: string | undefined;
  hasForce: boolean;
  format: Format;
}

/**
 * `balloons daily`: generates the daily puzzle files (PLAN.md §7.2). Prints them to stdout, or
 * with `--out` writes `<dir>/YYYY/YYYY-MM-DD.json` and rewrites `<dir>/manifest.json` from a
 * scan of the directory. Never overwrites a file without `--force`, and `--force` refuses any
 * date up to today. Exit 5 when a day fails to generate.
 */
export const dailyCommand: Command = {
  name: 'daily',
  summary: 'Generate the daily puzzle for a date or a range of dates.',
  usage: [
    'daily --date <YYYY-MM-DD> | --from <YYYY-MM-DD> --to <YYYY-MM-DD>',
    '      [--out <dir>] [--force] [--format json|ascii] [--today <YYYY-MM-DD>]',
  ],
  details: [
    '  --date <d>         One date.',
    '  --from <d> --to <d>  Every date from <d> to <d>, both included.',
    '  --out <dir>        Write <dir>/YYYY/YYYY-MM-DD.json and <dir>/manifest.json.',
    '                     Without it the files go to stdout (a JSON array for a range).',
    '  --force            Overwrite existing files. Refused for any date up to today.',
    '  --format json      Puzzle file(s) on stdout. Default. Ignored with --out.',
    '  --format ascii     Header, drawn board and code for each date.',
    "  --today <d>        Use <d> instead of the machine's UTC date (for tests).",
    '',
    `  Dates run from ${DAILY_EPOCH} (the first daily number) to 2199-12-31.`,
  ],
  allowedFlags: ['date', 'from', 'to', 'out', 'force', 'format', 'today'],
  async run(args) {
    const request = readRequest(args);
    if (!request.ok) {
      writeError(request.error.message);
      return ExitCode.USAGE;
    }
    return runRequest(request.value);
  },
};

function readRequest(args: CommandArgs): Result<DailyRequest> {
  const format = chooseFormat(args.format, FORMATS, 'json');
  if (!format.ok) {
    return format;
  }
  const dates = readDates(args);
  if (!dates.ok) {
    return dates;
  }
  const today = readToday(args.today);
  if (!today.ok) {
    return today;
  }
  if (args.hasForce && dates.value.some((date) => date <= today.value)) {
    return fail(
      USAGE_ERROR_CODE,
      `--force refuses dates up to today (${today.value}): published dailies never change.`,
    );
  }
  return ok({
    dates: dates.value,
    outDir: args.out,
    hasForce: args.hasForce,
    format: format.value,
  });
}

function readToday(text: string | undefined): Result<string> {
  if (text === undefined) {
    return ok(new Date().toISOString().slice(0, ISO_DATE_LENGTH));
  }
  return readDate('--today', text);
}

function readDate(flag: string, text: string): Result<string> {
  return isIsoDate(text)
    ? ok(text)
    : fail(USAGE_ERROR_CODE, `${flag} must be a YYYY-MM-DD date from 2000 to 2199.`);
}

/** A date to generate: valid, and not before the first daily. */
function readDailyDate(flag: string, text: string): Result<string> {
  const date = readDate(flag, text);
  if (date.ok && daysBetween(DAILY_EPOCH, date.value) < 0) {
    return fail(USAGE_ERROR_CODE, `${flag} ${text} is before the first daily (${DAILY_EPOCH}).`);
  }
  return date;
}

/** The dates of `--date`, or of `--from` to `--to`. */
function readDates(args: CommandArgs): Result<string[]> {
  const { date, from, to } = args;
  if (args.positionals.length > 0) {
    return fail(USAGE_ERROR_CODE, 'No input file is accepted.');
  }
  if (date !== undefined) {
    if (from !== undefined || to !== undefined) {
      return fail(USAGE_ERROR_CODE, 'Give --date, or --from with --to, not both.');
    }
    const single = readDailyDate('--date', date);
    return single.ok ? ok([single.value]) : single;
  }
  if (from === undefined || to === undefined) {
    return fail(USAGE_ERROR_CODE, 'Give --date <d>, or both --from <d> and --to <d>.');
  }
  return readRange(from, to);
}

function readRange(from: string, to: string): Result<string[]> {
  const first = readDailyDate('--from', from);
  const last = readDailyDate('--to', to);
  if (!first.ok) {
    return first;
  }
  if (!last.ok) {
    return last;
  }
  const dayCount = daysBetween(first.value, last.value) + 1;
  if (dayCount < 1) {
    return fail(USAGE_ERROR_CODE, '--from must not be after --to.');
  }
  return ok(Array.from({ length: dayCount }, (_, offset) => addDays(first.value, offset)));
}

function runRequest(request: DailyRequest): Promise<ExitCode> {
  if (request.outDir === undefined) {
    return Promise.resolve(printDailies(request));
  }
  return writeDailies(request.outDir, request);
}

/** Generates one day's puzzle and logs its progress line; `ok: false` carries the generator error. */
function generateDay(date: string): Result<Produced> {
  const startedAtMs = performance.now();
  const { weekday, ...params }: { weekday: number } & GenerateParams = dailyParams(date);
  const result = generate(dailySeed(date), params, {
    onProgress: (attempt) => writeProgress(`${date} attempt ${String(attempt)}`),
  });
  clearProgress();
  if (!result.ok) {
    writeLog(`${dayLabel(date)}  failed: ${result.error.code}`);
    return result;
  }
  const produced = produce(result.value, { date, number: dailyNumber(date), weekday });
  writeLog(progressLine(date, produced, performance.now() - startedAtMs));
  return ok(produced);
}

function dayLabel(date: string): string {
  return `${date} ${WEEKDAY_NAMES[weekdayOf(date) - 1] ?? '???'}`;
}

function progressLine(date: string, { generated, file }: Produced, elapsedMs: number): string {
  const size = `${String(file.size)}x${String(file.size)}`.padStart(SIZE_TEXT_WIDTH);
  const { tier, score } = generated.grade;
  const tierText = tier.padEnd(TIER_TEXT_WIDTH);
  return `${dayLabel(date)} ${size} ${tierText} score ${String(score)}  ok (${String(Math.round(elapsedMs))} ms)`;
}

function printDailies(request: DailyRequest): ExitCode {
  const produced: Produced[] = [];
  for (const date of request.dates) {
    const result = generateDay(date);
    if (!result.ok) {
      return exitCodeForGenerateError(result.error.code);
    }
    produced.push(result.value);
  }
  if (request.format === 'ascii') {
    writeText(produced.map(asciiBlockWithDate).join('\n\n'));
    return ExitCode.OK;
  }
  const [only] = produced;
  const value = produced.length === 1 && only ? only.file : produced.map((item) => item.file);
  writeText(JSON.stringify(value, null, JSON_INDENT));
  return ExitCode.OK;
}

function asciiBlockWithDate(produced: Produced): string {
  const daily = produced.file.meta?.daily;
  const title = daily ? `daily #${String(daily.number)}  ${dayLabel(daily.date)}\n` : '';
  return `${title}${asciiBlock(produced)}`;
}

async function writeDailies(outDir: string, request: DailyRequest): Promise<ExitCode> {
  let writtenCount = 0;
  let skippedCount = 0;
  let exitCode: ExitCode = ExitCode.OK;
  for (const date of request.dates) {
    const path = dailyFilePath(outDir, date);
    if (existsSync(path) && !request.hasForce) {
      writeLog(`${dayLabel(date)}  skipped (file exists)`);
      skippedCount += 1;
      continue;
    }
    const result = generateDay(date);
    if (!result.ok) {
      exitCode = exitCodeForGenerateError(result.error.code);
      break;
    }
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, `${JSON.stringify(result.value.file, null, JSON_INDENT)}\n`);
    writtenCount += 1;
  }
  await writeManifest(outDir);
  writeLog(
    `wrote ${String(writtenCount)} files, skipped ${String(skippedCount)} existing, generatorVersion ${String(GENERATOR_VERSION)}`,
  );
  return exitCode;
}

/** Rewrites `manifest.json` from a scan of every file in the directory. */
async function writeManifest(outDir: string): Promise<void> {
  const manifest = await scanManifest(outDir);
  if (manifest) {
    await writeFile(join(outDir, MANIFEST_FILE_NAME), manifestText(manifest));
  }
}
