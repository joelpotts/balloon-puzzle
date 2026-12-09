import { readFile, stat } from 'node:fs/promises';

import { MAX_PUZZLE_JSON_BYTES, decodeCode, parsePuzzleFile } from '@game/engine';
import type { Puzzle, PuzzleFile, Result, Solution } from '@game/engine';

import { USAGE_ERROR_CODE } from './exitCodes.js';
import { fail, ok } from './util/result.js';

const STDIN_MARKER = '-';

/** What the commands that read a puzzle get from `readPuzzleInput`. */
export interface PuzzleInput {
  puzzle: Puzzle;
  solution?: Solution;
  /** The normalised puzzle file; absent when the input was a share code. */
  file?: PuzzleFile;
}

/** Where a puzzle comes from: a positional file path (or `-`), or a share code. */
export interface PuzzleInputArgs {
  positionals: readonly string[];
  code?: string | undefined;
}

/** Reads, size-checks and validates a puzzle from a file, stdin or a share code. */
export async function readPuzzleInput(args: PuzzleInputArgs): Promise<Result<PuzzleInput>> {
  const { positionals, code } = args;
  if (code !== undefined && positionals.length > 0) {
    return fail(USAGE_ERROR_CODE, 'Give either a file (or "-") or --code, not both.');
  }
  if (code !== undefined) {
    return readFromCode(code);
  }
  if (positionals.length === 0) {
    return fail(USAGE_ERROR_CODE, 'Missing input: give a file, "-" for stdin, or --code <code>.');
  }
  if (positionals.length > 1) {
    return fail(USAGE_ERROR_CODE, 'Give only one input file.');
  }
  const text = await readJsonText(positionals[0] ?? STDIN_MARKER);
  if (!text.ok) {
    return text;
  }
  return parseJsonText(text.value);
}

function readFromCode(code: string): Result<PuzzleInput> {
  const decoded = decodeCode(code.trim());
  if (!decoded.ok) {
    return decoded;
  }
  return ok({ puzzle: decoded.value });
}

/** Reads and parses a JSON file (or stdin for `-`), with the same size cap as puzzle files. */
export async function readJsonFile(path: string): Promise<Result<unknown>> {
  const text = await readJsonText(path);
  return text.ok ? parseJson(text.value) : text;
}

function parseJson(text: string): Result<unknown> {
  try {
    return ok(JSON.parse(text) as unknown);
  } catch {
    return fail('INVALID_JSON', 'The input is not valid JSON.');
  }
}

function parseJsonText(text: string): Result<PuzzleInput> {
  const json = parseJson(text);
  if (!json.ok) {
    return json;
  }
  const parsed = parsePuzzleFile(json.value);
  if (!parsed.ok) {
    return parsed;
  }
  const { puzzle, solution, file } = parsed.value;
  return ok({ puzzle, file, ...(solution ? { solution } : {}) });
}

async function readJsonText(path: string): Promise<Result<string>> {
  if (path === STDIN_MARKER) {
    return readStdinText();
  }
  try {
    const { size } = await stat(path);
    if (size > MAX_PUZZLE_JSON_BYTES) {
      return tooLarge();
    }
    return ok((await readFile(path)).toString('utf8'));
  } catch {
    return fail('FILE_UNREADABLE', `Cannot read "${path}".`);
  }
}

async function readStdinText(): Promise<Result<string>> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of process.stdin) {
    const buffer = Buffer.from(chunk as Uint8Array);
    totalBytes += buffer.length;
    if (totalBytes > MAX_PUZZLE_JSON_BYTES) {
      return tooLarge();
    }
    chunks.push(buffer);
  }
  return ok(Buffer.concat(chunks).toString('utf8'));
}

function tooLarge<T>(): Result<T> {
  return fail('INPUT_TOO_LARGE', `The input is larger than ${MAX_PUZZLE_JSON_BYTES} bytes.`);
}

/** Writes single-line JSON plus a newline to stdout. */
export function writeJson(value: unknown): void {
  process.stdout.write(`${JSON.stringify(value)}\n`);
}

/** Writes text to stdout, adding a trailing newline when it has none. */
export function writeText(text: string): void {
  process.stdout.write(text.endsWith('\n') ? text : `${text}\n`);
}

/** Writes a diagnostic line to stderr. */
export function writeError(message: string): void {
  process.stderr.write(`balloons: ${message}\n`);
}

/** Writes a plain line to stderr, for progress reports that are not errors. */
export function writeLog(message: string): void {
  process.stderr.write(`${message}\n`);
}

/** Overwrites the current stderr line with a progress note; only when stderr is a terminal. */
export function writeProgress(text: string): void {
  if (process.stderr.isTTY) {
    // `\u001b[K` clears what a longer earlier line left behind.
    process.stderr.write(`\r\u001b[K${text}`);
  }
}

/** Clears the progress line written by `writeProgress`. */
export function clearProgress(): void {
  if (process.stderr.isTTY) {
    process.stderr.write('\r\u001b[K');
  }
}
