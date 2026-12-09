import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { buildBoard, generate, toAscii } from '@game/engine';
import type { GenerateParams, Result } from '@game/engine';

import { chooseFormat } from '../args.js';
import type { CommandArgs } from '../args.js';
import type { Command } from '../command.js';
import { ExitCode, USAGE_ERROR_CODE, exitCodeForGenerateError } from '../exitCodes.js';
import { readOptionalInteger, readRequiredInteger, readTier } from '../flagValues.js';
import { clearProgress, writeError, writeJson, writeProgress, writeText } from '../io.js';
import { produce } from '../produce.js';
import type { Produced } from '../produce.js';
import { fail, ok } from '../util/result.js';

const FORMATS = ['json', 'jsonl', 'code', 'ascii'] as const;
type Format = (typeof FORMATS)[number];
const CLI_OUTPUT_VERSION = 1;
const RANDOM_SEED_BYTES = 6;
/** `randomBytes(6).toString('base64url')` only uses A-Z a-z 0-9 - _, all valid in a seed. */
const SEED_FILTER = /[^A-Za-z0-9:_./#-]/gu;
const JSON_INDENT = 2;

/** Everything `generate` needs after the flags are checked. */
interface GenerateRequest {
  params: GenerateParams;
  seed: string;
  isSeedRandom: boolean;
  count: number;
  format: Format;
  outDir: string | undefined;
}

/**
 * `balloons generate`: makes puzzles with the engine generator. Exit 5 when no attempt
 * succeeds (JSON error on stdout for the json format), exit 2 for bad flags.
 */
export const generateCommand: Command = {
  name: 'generate',
  summary: 'Generate puzzles of a size and difficulty.',
  usage: [
    'generate --size <n> --difficulty <easy|medium|hard|expert> [--seed <s>] [--count <k>]',
    '         [--format json|jsonl|code|ascii] [--min-score n] [--max-score n]',
    '         [--max-attempts n] [--out <dir>]',
  ],
  details: [
    '  --seed <s>         Without it a random seed is used and printed to stderr.',
    '  --count <k>        With k > 1 the seeds are <seed>#1 ... <seed>#k.',
    '  --format json      Puzzle file (a JSON array when --count > 1). Default.',
    '  --format jsonl     One puzzle file per line.',
    '  --format code      One share code per line.',
    '  --format ascii     Header, drawn board and code.',
    '  --out <dir>        Write <code>.json files and print their paths.',
  ],
  allowedFlags: [
    'size',
    'difficulty',
    'seed',
    'count',
    'format',
    'min-score',
    'max-score',
    'max-attempts',
    'out',
  ],
  async run(args) {
    const request = readRequest(args);
    if (!request.ok) {
      writeError(request.error.message);
      return ExitCode.USAGE;
    }
    return runRequest(request.value);
  },
};

function readRequest(args: CommandArgs): Result<GenerateRequest> {
  const format = chooseFormat(args.format, FORMATS, 'json');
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
  const count = readOptionalInteger('--count', args.count);
  const scoreAndAttempts = readParamFlags(args);
  const failed = [count, scoreAndAttempts].find((result) => !result.ok);
  if (failed && !failed.ok) {
    return failed;
  }
  if (!count.ok || !scoreAndAttempts.ok) {
    return fail(USAGE_ERROR_CODE, 'Invalid arguments.');
  }
  if ((count.value ?? 1) < 1 || args.positionals.length > 0) {
    return fail(USAGE_ERROR_CODE, '--count must be at least 1 and no input file is accepted.');
  }
  return ok({
    params: { size: size.value, tier: tier.value, ...scoreAndAttempts.value },
    seed: args.seed ?? randomSeed(),
    isSeedRandom: args.seed === undefined,
    count: count.value ?? 1,
    format: format.value,
    outDir: args.out,
  });
}

/** The optional `--min-score`, `--max-score` and `--max-attempts` flags as generate params. */
function readParamFlags(args: CommandArgs): Result<Partial<GenerateParams>> {
  const minScore = readOptionalInteger('--min-score', args.minScore);
  const maxScore = readOptionalInteger('--max-score', args.maxScore);
  const maxAttempts = readOptionalInteger('--max-attempts', args.maxAttempts);
  if (!minScore.ok) {
    return minScore;
  }
  if (!maxScore.ok) {
    return maxScore;
  }
  if (!maxAttempts.ok) {
    return maxAttempts;
  }
  return ok({
    ...(minScore.value !== undefined ? { minScore: minScore.value } : {}),
    ...(maxScore.value !== undefined ? { maxScore: maxScore.value } : {}),
    ...(maxAttempts.value !== undefined ? { maxAttempts: maxAttempts.value } : {}),
  });
}

function randomSeed(): string {
  return randomBytes(RANDOM_SEED_BYTES).toString('base64url').replace(SEED_FILTER, '');
}

function seedsFor(request: GenerateRequest): string[] {
  if (request.count === 1) {
    return [request.seed];
  }
  return Array.from(
    { length: request.count },
    (_, index) => `${request.seed}#${String(index + 1)}`,
  );
}

async function runRequest(request: GenerateRequest): Promise<ExitCode> {
  if (request.isSeedRandom) {
    writeError(`seed: ${request.seed}`);
  }
  const produced: Produced[] = [];
  for (const seed of seedsFor(request)) {
    const result = generate(seed, request.params, {
      onProgress: (attempt) => writeProgress(`attempt ${String(attempt)}`),
    });
    clearProgress();
    if (!result.ok) {
      return reportFailure(result.error, request.format);
    }
    produced.push(produce(result.value));
  }
  if (request.outDir !== undefined) {
    await writeFiles(request.outDir, produced);
    return ExitCode.OK;
  }
  printProduced(produced, request.format);
  return ExitCode.OK;
}

function reportFailure(error: { code: string; message: string }, format: Format): ExitCode {
  writeError(`${error.code}: ${error.message}`);
  const exitCode = exitCodeForGenerateError(error.code);
  if (format === 'json') {
    writeJson({ cliOutputVersion: CLI_OUTPUT_VERSION, error });
  }
  return exitCode;
}

function printProduced(produced: readonly Produced[], format: Format): void {
  if (format === 'json') {
    const [only] = produced;
    const value = produced.length === 1 && only ? only.file : produced.map((item) => item.file);
    writeText(JSON.stringify(value, null, JSON_INDENT));
    return;
  }
  if (format === 'jsonl') {
    produced.forEach((item) => writeJson(item.file));
    return;
  }
  if (format === 'code') {
    produced.forEach((item) => writeText(item.code));
    return;
  }
  writeText(produced.map(asciiBlock).join('\n\n'));
}

function asciiBlock({ generated, code }: Produced): string {
  const { seed, generatorVersion, grade, attempts, puzzle } = generated;
  const header = `seed: ${seed}  generator: v${String(generatorVersion)}  tier: ${grade.tier}  score: ${String(grade.score)}  attempts: ${String(attempts)}`;
  return [header, toAscii(buildBoard(puzzle)), `code: ${code}`].join('\n');
}

async function writeFiles(outDir: string, produced: readonly Produced[]): Promise<void> {
  await mkdir(outDir, { recursive: true });
  for (const { code, file } of produced) {
    const path = join(outDir, `${code}.json`);
    await writeFile(path, `${JSON.stringify(file, null, JSON_INDENT)}\n`);
    writeText(path);
  }
}
