const SEED_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const SEED_LENGTH = 8;
/** Largest multiple of the alphabet length that fits in a byte; larger bytes are skipped to avoid bias. */
const UNBIASED_BYTE_LIMIT = 248;

/** A random seed of 8 characters from `[A-Za-z0-9]`. Randomness lives here, not in the engine. */
export function randomSeed(): string {
  let seed = '';
  while (seed.length < SEED_LENGTH) {
    const bytes = crypto.getRandomValues(new Uint8Array(SEED_LENGTH));
    for (const byte of bytes) {
      if (byte < UNBIASED_BYTE_LIMIT && seed.length < SEED_LENGTH) {
        seed += SEED_ALPHABET[byte % SEED_ALPHABET.length];
      }
    }
  }
  return seed;
}
