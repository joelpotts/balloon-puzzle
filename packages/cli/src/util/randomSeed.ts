import { randomBytes } from 'node:crypto';

const RANDOM_SEED_BYTES = 6;
/** `randomBytes(6).toString('base64url')` only uses A-Z a-z 0-9 - _, all valid in a seed. */
const SEED_FILTER = /[^A-Za-z0-9:_./#-]/gu;

/** A random seed that the engine accepts; the CLI prints it so the puzzle can be regenerated. */
export function randomSeed(): string {
  return randomBytes(RANDOM_SEED_BYTES).toString('base64url').replace(SEED_FILTER, '');
}
