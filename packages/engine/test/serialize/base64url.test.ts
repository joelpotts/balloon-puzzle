import { describe, expect, it } from 'vitest';

import { decodeBase64Url, encodeBase64Url } from '../../src/serialize/base64url.js';

function bytesOf(text: string): number[] {
  return [...text].map((char) => char.charCodeAt(0));
}

function errorCodeOf(text: string): string {
  const result = decodeBase64Url(text);
  return result.ok ? 'ok' : result.error.code;
}

const RFC4648_VECTORS: readonly (readonly [string, string])[] = [
  ['', ''],
  ['f', 'Zg'],
  ['fo', 'Zm8'],
  ['foo', 'Zm9v'],
  ['foob', 'Zm9vYg'],
  ['fooba', 'Zm9vYmE'],
  ['foobar', 'Zm9vYmFy'],
];

describe('encodeBase64Url', () => {
  it.each(RFC4648_VECTORS)('encodes %j as %j (RFC 4648 §5)', (text, expected) => {
    expect(encodeBase64Url(bytesOf(text))).toBe(expected);
  });

  it('uses - and _ instead of + and /', () => {
    expect(encodeBase64Url([0xfb, 0xff, 0xbf])).toBe('-_-_');
  });
});

describe('decodeBase64Url', () => {
  it.each(RFC4648_VECTORS)('decodes %j back from %j', (text, encoded) => {
    expect(decodeBase64Url(encoded)).toEqual({ ok: true, value: bytesOf(text) });
  });

  it('round-trips every byte value', () => {
    const bytes = Array.from({ length: 256 }, (_, value) => value);

    expect(decodeBase64Url(encodeBase64Url(bytes))).toEqual({ ok: true, value: bytes });
  });

  it.each(['Zm9v+A', 'Zm9v/A', 'Zg==', 'Zm 9v'])('rejects %j: bad characters', (text) => {
    expect(errorCodeOf(text)).toBe('BAD_CODE_CHARS');
  });

  it('rejects a length that no byte count produces', () => {
    expect(errorCodeOf('Zm9vY')).toBe('BAD_CODE_LENGTH');
  });

  it('rejects non-zero leftover bits', () => {
    expect(errorCodeOf('Zh')).toBe('TRAILING_DATA');
  });
});
