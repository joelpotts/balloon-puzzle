import { describe, expect, it } from 'vitest';

import { crc8 } from '../../src/serialize/crc8.js';

describe('crc8', () => {
  it('is 0 for no bytes', () => {
    expect(crc8([])).toBe(0);
  });

  it('matches the CRC-8 (poly 0x07) check value for "123456789"', () => {
    const bytes = [...'123456789'].map((char) => char.charCodeAt(0));

    expect(crc8(bytes)).toBe(0xf4);
  });

  it('gives the checksum byte of the PLAN §3.4 test vector', () => {
    const body = [0x01, 0x05, 0x41, 0x52, 0x04, 0x02, 0x90, 0x22, 0x32, 0x12, 0x11, 0x11];

    expect(crc8(body)).toBe(0x9e);
  });
});
