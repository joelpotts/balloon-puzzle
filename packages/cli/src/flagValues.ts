import type { Result, Tier } from '@game/engine';

import { USAGE_ERROR_CODE } from './exitCodes.js';
import { fail, ok } from './util/result.js';

/** The tiers `--difficulty` accepts, easiest first. */
export const TIERS: readonly Tier[] = ['easy', 'medium', 'hard', 'expert'];

/** Reads the required `--difficulty` flag. */
export function readTier(text: string | undefined): Result<Tier> {
  if (text === undefined) {
    return fail(USAGE_ERROR_CODE, 'Missing --difficulty.');
  }
  const tier = TIERS.find((candidate) => candidate === text);
  return tier
    ? ok(tier)
    : fail(USAGE_ERROR_CODE, `--difficulty must be one of: ${TIERS.join(', ')}.`);
}

/** Reads a required whole-number flag such as `--size`. */
export function readRequiredInteger(flag: string, text: string | undefined): Result<number> {
  if (text === undefined) {
    return fail(USAGE_ERROR_CODE, `Missing ${flag}.`);
  }
  return parseInteger(flag, text);
}

/** Reads an optional whole-number flag; `undefined` when it was not given. */
export function readOptionalInteger(
  flag: string,
  text: string | undefined,
): Result<number | undefined> {
  return text === undefined ? ok(undefined) : parseInteger(flag, text);
}

function parseInteger(flag: string, text: string): Result<number> {
  if (!/^-?\d+$/u.test(text)) {
    return fail(USAGE_ERROR_CODE, `${flag} must be a whole number.`);
  }
  return ok(Number(text));
}
