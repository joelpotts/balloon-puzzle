import { buildBoard, validatePuzzle } from '../board.js';
import { computeTargets } from '../rules.js';
import type { Piece, Puzzle, Result, Solution, Tier } from '../types.js';
import { fail, ok } from '../util/result.js';
import { FORMAT_VERSION } from '../version.js';

const FORMAT_NAME = 'rect-count-puzzle';
const MAX_PIECES = 225;
const MAX_META_DEPTH = 8;
const FIRST_WEEKDAY = 1;
const LAST_WEEKDAY = 7;
const SOLUTION_PATTERN = /^[01]*$/;
const TIERS: readonly string[] = ['easy', 'medium', 'hard', 'expert'];
const FORBIDDEN_KEYS: readonly string[] = ['__proto__', 'constructor', 'prototype'];
const KNOWN_META_KEYS = [
  'id',
  'generatorVersion',
  'engineVersion',
  'seed',
  'tier',
  'score',
  'maxLevel',
  'techniques',
  'daily',
] as const;

/** Largest accepted puzzle JSON text, in characters; callers check it before `JSON.parse`. */
export const MAX_PUZZLE_JSON_BYTES = 65536;

/** Optional puzzle metadata; unknown keys are kept so newer files survive a round trip. */
export interface PuzzleFileMeta {
  /** Share code (BP-07). */
  id?: string;
  generatorVersion?: number;
  engineVersion?: string;
  seed?: string | null;
  tier?: Tier;
  score?: number;
  maxLevel?: number;
  techniques?: Record<string, number>;
  /** `weekday` is 1 = Monday .. 7 = Sunday. */
  daily?: { date: string; number: number; weekday: number };
  [key: string]: unknown;
}

/** The versioned puzzle file (PLAN.md §3.3). */
export interface PuzzleFile {
  format: 'rect-count-puzzle';
  formatVersion: 1;
  size: number;
  /** `[row, col, width, height]` per piece, in canonical order. */
  pieces: [row: number, col: number, width: number, height: number][];
  rowTargets: number[];
  colTargets: number[];
  /** One `0`/`1` per piece, `1` = kept. */
  solution?: string;
  meta?: PuzzleFileMeta;
}

/** What `parsePuzzleFile` returns for a valid file. */
export interface ParsedPuzzleFile {
  puzzle: Puzzle;
  solution?: Solution;
  file: PuzzleFile;
}

/**
 * Builds the file object for a puzzle. Key order is stable (format, formatVersion, size,
 * pieces, rowTargets, colTargets, solution, meta; known meta keys first) so files diff cleanly.
 * Callers serialize with `JSON.stringify(file, null, 2)` plus a trailing newline.
 */
export function toPuzzleFile(input: {
  puzzle: Puzzle;
  solution?: Solution;
  meta?: PuzzleFileMeta;
}): PuzzleFile {
  const { puzzle, solution, meta } = input;
  return {
    format: FORMAT_NAME,
    formatVersion: FORMAT_VERSION,
    size: puzzle.size,
    pieces: puzzle.pieces.map((piece) => [piece.row, piece.col, piece.width, piece.height]),
    rowTargets: [...puzzle.rowTargets],
    colTargets: [...puzzle.colTargets],
    ...(solution ? { solution: solution.map((isKept) => (isKept ? '1' : '0')).join('') } : {}),
    ...(meta ? { meta: orderMeta(meta) } : {}),
  };
}

/**
 * Validates an untrusted, already-parsed puzzle file (PLAN.md §3.3). Never throws; uniqueness of
 * the solution is not checked. Unknown top-level keys are ignored, unknown `meta` keys kept.
 */
export function parsePuzzleFile(json: unknown): Result<ParsedPuzzleFile> {
  if (!isRecord(json)) {
    return fail('BAD_SHAPE', 'A puzzle file must be an object.');
  }
  if (hasForbiddenKey(json)) {
    return fail('BAD_SHAPE', 'A puzzle file must not contain reserved keys.');
  }
  const header = checkHeader(json);
  if (!header.ok) {
    return header;
  }
  const puzzle = readPuzzle(json);
  if (!puzzle.ok) {
    return puzzle;
  }
  const solution = readSolution(json.solution, puzzle.value);
  if (!solution.ok) {
    return solution;
  }
  const meta = readMeta(json.meta);
  if (!meta.ok) {
    return meta;
  }

  const solutionPart = solution.value ? { solution: solution.value } : {};
  const metaPart = meta.value ? { meta: meta.value } : {};
  const file = toPuzzleFile({ puzzle: puzzle.value, ...solutionPart, ...metaPart });
  return ok({ puzzle: puzzle.value, ...solutionPart, file });
}

function orderMeta(meta: PuzzleFileMeta): PuzzleFileMeta {
  const ordered: PuzzleFileMeta = {};
  for (const key of KNOWN_META_KEYS) {
    if (meta[key] !== undefined) {
      Object.assign(ordered, { [key]: meta[key] });
    }
  }
  for (const [key, value] of Object.entries(meta)) {
    if (!(key in ordered)) {
      ordered[key] = value;
    }
  }
  return ordered;
}

function checkHeader(json: Record<string, unknown>): Result<true> {
  if (json.format !== FORMAT_NAME) {
    return fail('UNKNOWN_FORMAT', `format must be "${FORMAT_NAME}".`, 'format');
  }
  const version = json.formatVersion;
  if (!isInteger(version) || version < 1) {
    return fail('BAD_SHAPE', 'formatVersion must be a positive integer.', 'formatVersion');
  }
  if (version > FORMAT_VERSION) {
    return fail(
      'UNSUPPORTED_VERSION',
      `formatVersion ${version} is newer than the supported ${FORMAT_VERSION}.`,
      'formatVersion',
    );
  }
  return ok(true);
}

function readPuzzle(json: Record<string, unknown>): Result<Puzzle> {
  const pieces = readPieces(json.pieces);
  if (!pieces.ok) {
    return pieces;
  }
  return validatePuzzle({
    size: json.size,
    pieces: pieces.value,
    rowTargets: json.rowTargets,
    colTargets: json.colTargets,
  });
}

function readPieces(value: unknown): Result<Piece[]> {
  if (!Array.isArray(value)) {
    return fail('BAD_SHAPE', 'pieces must be an array.', 'pieces');
  }
  if (value.length > MAX_PIECES) {
    return fail('TOO_MANY_PIECES', `A puzzle has at most ${MAX_PIECES} pieces.`, 'pieces');
  }
  const pieces: Piece[] = [];
  for (const [id, tuple] of value.entries()) {
    if (!isPieceTuple(tuple)) {
      return fail(
        'BAD_SHAPE',
        'A piece must be [row, col, width, height] of integers.',
        `pieces[${id}]`,
      );
    }
    const [row, col, width, height] = tuple;
    pieces.push({ id, row, col, width, height });
  }
  return ok(pieces);
}

function isPieceTuple(value: unknown): value is [number, number, number, number] {
  return Array.isArray(value) && value.length === 4 && value.every(isInteger);
}

function readSolution(value: unknown, puzzle: Puzzle): Result<Solution | undefined> {
  if (value === undefined) {
    return ok(undefined);
  }
  if (
    typeof value !== 'string' ||
    value.length !== puzzle.pieces.length ||
    !SOLUTION_PATTERN.test(value)
  ) {
    return fail('BAD_SOLUTION', 'solution must hold one 0/1 per piece.', 'solution');
  }
  const solution: Solution = [...value].map((digit) => digit === '1');
  const targets = computeTargets(buildBoard(puzzle), solution);
  if (
    !sameNumbers(targets.rows, puzzle.rowTargets) ||
    !sameNumbers(targets.cols, puzzle.colTargets)
  ) {
    return fail('SOLUTION_MISMATCH', 'solution does not produce the given targets.', 'solution');
  }
  return ok(solution);
}

function sameNumbers(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function readMeta(value: unknown): Result<PuzzleFileMeta | undefined> {
  if (value === undefined) {
    return ok(undefined);
  }
  if (!isRecord(value) || !isPlainJson(value, 0)) {
    return fail('BAD_META', 'meta must be a plain JSON object.', 'meta');
  }
  const badKey = KNOWN_META_KEYS.find(
    (key) => value[key] !== undefined && !isValidMetaField(key, value[key]),
  );
  if (badKey) {
    return fail('BAD_META', `meta.${badKey} has the wrong type.`, `meta.${badKey}`);
  }
  return ok(value);
}

function isValidMetaField(key: (typeof KNOWN_META_KEYS)[number], value: unknown): boolean {
  switch (key) {
    case 'id':
    case 'engineVersion':
      return typeof value === 'string';
    case 'seed':
      return value === null || typeof value === 'string';
    case 'generatorVersion':
    case 'maxLevel':
      return isInteger(value);
    case 'score':
      return isFiniteNumber(value);
    case 'tier':
      return typeof value === 'string' && TIERS.includes(value);
    case 'techniques':
      return isRecord(value) && Object.values(value).every(isFiniteNumber);
    case 'daily':
      return isDaily(value);
  }
}

function isDaily(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.date === 'string' &&
    isInteger(value.number) &&
    isInteger(value.weekday) &&
    value.weekday >= FIRST_WEEKDAY &&
    value.weekday <= LAST_WEEKDAY
  );
}

/** True for JSON-like data of bounded depth without reserved keys (so no cycles either). */
function isPlainJson(value: unknown, depth: number): boolean {
  if (depth > MAX_META_DEPTH) {
    return false;
  }
  if (Array.isArray(value)) {
    return value.every((item) => isPlainJson(item, depth + 1));
  }
  if (isRecord(value)) {
    return (
      !hasForbiddenKey(value) && Object.values(value).every((item) => isPlainJson(item, depth + 1))
    );
  }
  return (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    isFiniteNumber(value)
  );
}

function hasForbiddenKey(record: Record<string, unknown>): boolean {
  return Object.keys(record).some((key) => FORBIDDEN_KEYS.includes(key));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}
