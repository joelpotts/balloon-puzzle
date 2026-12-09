const CRC8_POLY = 0x07;
const BYTE_BITS = 8;
const TOP_BIT = 0x80;
const BYTE_MASK = 0xff;

/** CRC-8 with polynomial 0x07, initial value 0, no reflection and no final XOR (PLAN.md §3.4). */
export function crc8(bytes: readonly number[]): number {
  let crc = 0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < BYTE_BITS; bit++) {
      const shifted = (crc << 1) & BYTE_MASK;
      crc = crc & TOP_BIT ? shifted ^ CRC8_POLY : shifted;
    }
  }
  return crc;
}
