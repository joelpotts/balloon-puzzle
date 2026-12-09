/** A seeded, deterministic random number generator (PLAN §3.5). */
export interface Rng {
  /** Next raw output: an integer in 0 .. 2^32-1. */
  nextU32(): number;
  /** Unbiased integer in 0 .. maxExclusive-1, by rejection sampling. Requires 1 ≤ maxExclusive ≤ 2^32. */
  int(maxExclusive: number): number;
  /** A uniformly chosen element. Throws on an empty array. */
  pick<T>(xs: readonly T[]): T;
  /** An element chosen in proportion to its integer weight. Weights are ≥ 0 and their total is > 0. */
  weighted<T>(xs: readonly { item: T; weight: number }[]): T;
  /** Shuffles in place with Fisher–Yates and returns the same array. */
  shuffle<T>(xs: T[]): T[];
  /**
   * An independent stream, `createRng(seed + "/" + label)`. Does not consume from this stream.
   * The label uses the seed alphabet, but the derived seed may exceed 64 characters.
   */
  fork(label: string): Rng;
}

type StateWords = readonly [number, number, number, number];

const SEED_PATTERN = /^[A-Za-z0-9:_./#-]{0,64}$/;
const FORK_LABEL_PATTERN = /^[A-Za-z0-9:_./#-]*$/;
const FORK_SEPARATOR = '/';
const WARM_UP_OUTPUTS = 12;
const TWO_POW_32 = 0x100000000;

// cyrb128 constants from the published reference implementation.
const CYRB_INIT: StateWords = [1779033703, 3144134277, 1013904242, 2773480762];
const CYRB_MUL: StateWords = [597399067, 2869860233, 951274213, 2716044179];

/**
 * Hashes a string into four 32-bit words with cyrb128 (published reference algorithm).
 * Reads `charCodeAt` directly, so no text encoder is needed.
 */
function hashSeed(seed: string): StateWords {
  let [h1, h2, h3, h4] = CYRB_INIT;
  const [mul1, mul2, mul3, mul4] = CYRB_MUL;
  for (let i = 0; i < seed.length; i++) {
    const code = seed.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ code, mul1);
    h2 = h3 ^ Math.imul(h2 ^ code, mul2);
    h3 = h4 ^ Math.imul(h3 ^ code, mul3);
    h4 = h1 ^ Math.imul(h4 ^ code, mul4);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), mul1);
  h2 = Math.imul(h4 ^ (h2 >>> 22), mul2);
  h3 = Math.imul(h1 ^ (h3 >>> 17), mul3);
  h4 = Math.imul(h2 ^ (h4 >>> 19), mul4);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

/** Creates the sfc32 step function (published reference algorithm) from four state words. */
function createSfc32(seedWords: StateWords): () => number {
  let [a, b, c, counter] = seedWords;
  a |= 0;
  b |= 0;
  c |= 0;
  counter |= 0;
  return () => {
    const output = (((a + b) | 0) + counter) | 0;
    counter = (counter + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + output) | 0;
    return output >>> 0;
  };
}

/** True when the seed is 0-64 characters from `A-Z a-z 0-9 : _ . / # -` (PLAN.md §3.5). */
export function isValidSeed(seed: string): boolean {
  return SEED_PATTERN.test(seed);
}

function assertValidSeed(functionName: string, seed: string): void {
  if (!isValidSeed(seed)) {
    throw new RangeError(
      `${functionName}: seed must be 0-64 characters from A-Z a-z 0-9 : _ . / # -`,
    );
  }
}

/**
 * Creates a deterministic generator from a seed string.
 *
 * The seed is hashed with cyrb128 into the four sfc32 state words, then the first 12 outputs are
 * discarded as warm-up. Any change to this output requires a `GENERATOR_VERSION` bump.
 * See PLAN.md §3.5.
 *
 * @throws RangeError if the seed does not match `[A-Za-z0-9:_./#-]{0,64}`.
 */
export function createRng(seed: string): Rng {
  assertValidSeed('createRng', seed);
  return createRngFromCheckedSeed(seed);
}

/**
 * The body of `createRng`, for a seed that is already known to be safe. Forks come here so that
 * a 64-character seed can still fork (`<seed>/attempt#12/tiling` is longer than 64 characters).
 */
function createRngFromCheckedSeed(seed: string): Rng {
  const nextU32 = createSfc32(hashSeed(seed));
  for (let i = 0; i < WARM_UP_OUTPUTS; i++) {
    nextU32();
  }

  function int(maxExclusive: number): number {
    if (!Number.isInteger(maxExclusive) || maxExclusive < 1 || maxExclusive > TWO_POW_32) {
      throw new RangeError('rng.int: maxExclusive must be an integer from 1 to 2^32');
    }
    // Redraw values from the final, partial block so that every residue is equally likely.
    const limit = TWO_POW_32 - (TWO_POW_32 % maxExclusive);
    let value = nextU32();
    while (value >= limit) {
      value = nextU32();
    }
    return value % maxExclusive;
  }

  function pick<T>(xs: readonly T[]): T {
    if (xs.length === 0) {
      throw new RangeError('rng.pick: array is empty');
    }
    // The index is below xs.length, so the element exists (it may itself be undefined if T allows).
    return xs[int(xs.length)] as T;
  }

  function weighted<T>(xs: readonly { item: T; weight: number }[]): T {
    let total = 0;
    for (const { weight } of xs) {
      if (!Number.isSafeInteger(weight) || weight < 0) {
        throw new RangeError('rng.weighted: weights must be integers ≥ 0');
      }
      total += weight;
    }
    if (total <= 0) {
      throw new RangeError('rng.weighted: total weight must be > 0');
    }
    let remaining = int(total);
    for (const { item, weight } of xs) {
      if (remaining < weight) {
        return item;
      }
      remaining -= weight;
    }
    throw new Error('rng.weighted: unreachable, the draw is always below the total weight');
  }

  function shuffle<T>(xs: T[]): T[] {
    // Walks from the end; changing the direction changes every shuffle's output.
    for (let i = xs.length - 1; i > 0; i--) {
      const j = int(i + 1);
      const held = xs[i] as T;
      xs[i] = xs[j] as T;
      xs[j] = held;
    }
    return xs;
  }

  function fork(label: string): Rng {
    if (!FORK_LABEL_PATTERN.test(label)) {
      throw new RangeError('rng.fork: label must use only A-Z a-z 0-9 : _ . / # -');
    }
    return createRngFromCheckedSeed(seed + FORK_SEPARATOR + label);
  }

  return { nextU32, int, pick, weighted, shuffle, fork };
}
