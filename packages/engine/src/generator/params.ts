import { isValidSeed } from '../rng.js';
import type { Result, Tier } from '../types.js';
import { fail, ok } from '../util/result.js';
import type { GenerateParams } from './generate.js';
import type { SizeProfile } from './profiles.js';

const MIN_SIZE = 3;
const MAX_SIZE = 15;
const TIERS: readonly Tier[] = ['easy', 'medium', 'hard', 'expert'];
const MAX_PIECE_SIDE = 4;
const MAX_PERCENT = 100;

/**
 * Checks the seed and params of `generate`. They may come from a CLI flag, a worker message or a
 * profile file, so every problem is a `BAD_PARAMS` result rather than a throw.
 */
export function checkGenerateInput(seed: string, params: GenerateParams): Result<null> {
  if (typeof seed !== 'string' || !isValidSeed(seed)) {
    return badParams('seed must be 0-64 characters from A-Z a-z 0-9 : _ . / # -.', 'seed');
  }
  const { size, tier, minScore, maxScore, maxAttempts, profile } = params;
  if (!Number.isInteger(size) || size < MIN_SIZE || size > MAX_SIZE) {
    return badParams(`size must be an integer from ${MIN_SIZE} to ${MAX_SIZE}.`, 'size');
  }
  if (!TIERS.includes(tier)) {
    return badParams(`tier must be one of ${TIERS.join(', ')}.`, 'tier');
  }
  if (minScore !== undefined && !Number.isFinite(minScore)) {
    return badParams('minScore must be a finite number.', 'minScore');
  }
  if (maxScore !== undefined && !Number.isFinite(maxScore)) {
    return badParams('maxScore must be a finite number.', 'maxScore');
  }
  if (minScore !== undefined && maxScore !== undefined && minScore > maxScore) {
    return badParams('minScore must not be greater than maxScore.', 'minScore');
  }
  if (maxAttempts !== undefined && (!Number.isSafeInteger(maxAttempts) || maxAttempts < 1)) {
    return badParams('maxAttempts must be a positive integer.', 'maxAttempts');
  }
  return profile === undefined ? ok(null) : checkProfile(profile);
}

/**
 * Checks the profile fields that would otherwise make the tiling or the keep draw throw. The
 * profile may come from a file, so its shape is checked before any field is read.
 */
function checkProfile(profile: SizeProfile): Result<null> {
  if (!isObject(profile)) {
    return badParams('profile must be an object.', 'profile');
  }
  const { shapes, keepPercent, maxSide, maxArea, maxRepairs } = profile;
  const isShapeValid = (shape: unknown): boolean =>
    isObject(shape) &&
    isIntegerFrom(1, shape.w) &&
    isIntegerFrom(1, shape.h) &&
    isIntegerFrom(1, shape.weight);
  if (!Array.isArray(shapes) || !shapes.every(isShapeValid)) {
    return badParams('profile.shapes needs integer w, h ≥ 1 and weight ≥ 1.', 'profile.shapes');
  }
  const percentRange: unknown = keepPercent;
  if (!Array.isArray(percentRange) || percentRange.length !== 2) {
    return badParams(
      'profile.keepPercent must be [min, max] with 0 ≤ min ≤ max ≤ 100.',
      'profile.keepPercent',
    );
  }
  const [minPercent, maxPercent] = percentRange as [unknown, unknown];
  if (
    !isIntegerFrom(0, minPercent) ||
    !isIntegerFrom(minPercent, maxPercent) ||
    maxPercent > MAX_PERCENT
  ) {
    return badParams(
      'profile.keepPercent must be [min, max] with 0 ≤ min ≤ max ≤ 100.',
      'profile.keepPercent',
    );
  }
  if (!isIntegerFrom(1, maxSide) || maxSide > MAX_PIECE_SIDE) {
    return badParams(
      `profile.maxSide must be an integer from 1 to ${MAX_PIECE_SIDE}.`,
      'profile.maxSide',
    );
  }
  if (!isIntegerFrom(1, maxArea)) {
    return badParams('profile.maxArea must be a positive integer.', 'profile.maxArea');
  }
  if (!isIntegerFrom(0, maxRepairs)) {
    return badParams('profile.maxRepairs must be an integer ≥ 0.', 'profile.maxRepairs');
  }
  return ok(null);
}

function isIntegerFrom(min: number, value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function badParams(message: string, path: string): Result<null> {
  return fail('BAD_PARAMS', message, path);
}
