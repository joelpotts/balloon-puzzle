import type { Result } from '../types.js';
import { fail, ok } from '../util/result.js';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const SEXTET_BITS = 6;
const SEXTET_MASK = 0x3f;
const BYTE_BITS = 8;
const BYTE_MASK = 0xff;

/** Encodes bytes as base64url without padding (RFC 4648 §5). */
export function encodeBase64Url(bytes: readonly number[]): string {
  let text = '';
  let buffer = 0;
  let bufferedBits = 0;
  for (const byte of bytes) {
    buffer = (buffer << BYTE_BITS) | byte;
    bufferedBits += BYTE_BITS;
    while (bufferedBits >= SEXTET_BITS) {
      bufferedBits -= SEXTET_BITS;
      text += ALPHABET.charAt((buffer >> bufferedBits) & SEXTET_MASK);
    }
    buffer &= (1 << bufferedBits) - 1;
  }
  if (bufferedBits > 0) {
    text += ALPHABET.charAt((buffer << (SEXTET_BITS - bufferedBits)) & SEXTET_MASK);
  }
  return text;
}

/**
 * Decodes unpadded base64url. Only the canonical form is accepted, so every byte sequence has
 * exactly one text: a length no byte count produces gives `BAD_CODE_LENGTH`, a character outside
 * the alphabet gives `BAD_CODE_CHARS`, and non-zero leftover bits give `TRAILING_DATA`.
 */
export function decodeBase64Url(text: string): Result<number[]> {
  const bytes: number[] = [];
  let buffer = 0;
  let bufferedBits = 0;
  for (const char of text) {
    const sextet = ALPHABET.indexOf(char);
    if (sextet < 0) {
      return fail('BAD_CODE_CHARS', 'The code contains characters that are not base64url.');
    }
    buffer = (buffer << SEXTET_BITS) | sextet;
    bufferedBits += SEXTET_BITS;
    if (bufferedBits >= BYTE_BITS) {
      bufferedBits -= BYTE_BITS;
      bytes.push((buffer >> bufferedBits) & BYTE_MASK);
      buffer &= (1 << bufferedBits) - 1;
    }
  }
  if (bufferedBits >= SEXTET_BITS) {
    return fail('BAD_CODE_LENGTH', 'The code has an impossible length.');
  }
  if (buffer !== 0) {
    return fail('TRAILING_DATA', 'The code has non-zero padding bits.');
  }
  return ok(bytes);
}
