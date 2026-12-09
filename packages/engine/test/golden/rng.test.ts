import { describe, expect, it } from 'vitest';

import { createRng } from '../../src/index.js';

/**
 * Hard-coded first 16 outputs after the 12-output warm-up. They were produced by the published
 * cyrb128 and sfc32 reference code run separately, and are re-checked below against a BigInt
 * implementation that shares no code or arithmetic style with `src/rng.ts`.
 */
const GOLDEN_OUTPUTS: Record<string, number[]> = {
  '': [
    780688151, 1369530603, 4170761935, 2420727049, 3315390910, 31621017, 4095259433, 4180064351,
    2911900625, 2048170805, 1255559921, 37096647, 3933766783, 324343889, 2959807682, 3007692281,
  ],
  a: [
    2301971861, 3960794484, 1836260868, 3673899221, 990667247, 3312596446, 3040130840, 4004746764,
    921729419, 2886162653, 948503688, 1980308586, 3515815590, 1456399701, 1217623278, 2104513899,
  ],
  'daily:2026-01-01': [
    877511012, 1672462475, 3692117740, 4103604254, 3657803742, 1938249337, 1896287634, 341605428,
    3051573105, 4003410907, 1343705353, 3787173367, 2121979955, 1740915031, 2182519022, 370955499,
  ],
};

const MASK_32 = 0xffffffffn;

function mul32(x: bigint, y: bigint): bigint {
  return (x * y) & MASK_32;
}

function rotateLeft32(x: bigint, bits: bigint): bigint {
  return ((x << bits) | (x >> (32n - bits))) & MASK_32;
}

/** cyrb128 on unsigned BigInts: every step is masked to 32 bits instead of using Math.imul. */
function referenceCyrb128(seed: string): bigint[] {
  let h1 = 1779033703n;
  let h2 = 3144134277n;
  let h3 = 1013904242n;
  let h4 = 2773480762n;
  for (const char of seed) {
    const k = BigInt(char.charCodeAt(0));
    h1 = h2 ^ mul32(h1 ^ k, 597399067n);
    h2 = h3 ^ mul32(h2 ^ k, 2869860233n);
    h3 = h4 ^ mul32(h3 ^ k, 951274213n);
    h4 = h1 ^ mul32(h4 ^ k, 2716044179n);
  }
  h1 = mul32(h3 ^ (h1 >> 18n), 597399067n);
  h2 = mul32(h4 ^ (h2 >> 22n), 2869860233n);
  h3 = mul32(h1 ^ (h3 >> 17n), 951274213n);
  h4 = mul32(h2 ^ (h4 >> 19n), 2716044179n);
  const mix = h2 ^ h3 ^ h4;
  return [h1 ^ mix, h2 ^ h1 ^ mix, h3 ^ h1 ^ mix, h4 ^ h1 ^ mix];
}

/** sfc32 on unsigned BigInts, returning outputs after discarding `skip` of them. */
function referenceSfc32Outputs(seed: string, skip: number, count: number): number[] {
  let [a, b, c, counter] = referenceCyrb128(seed) as [bigint, bigint, bigint, bigint];
  const outputs: number[] = [];
  for (let step = 0; step < skip + count; step++) {
    const sum = (a + b + counter) & MASK_32;
    counter = (counter + 1n) & MASK_32;
    a = b ^ (b >> 9n);
    b = (c + (c << 3n)) & MASK_32;
    c = (rotateLeft32(c, 21n) + sum) & MASK_32;
    if (step >= skip) {
      outputs.push(Number(sum));
    }
  }
  return outputs;
}

describe('createRng golden outputs', () => {
  it.each(Object.keys(GOLDEN_OUTPUTS))(
    'matches the hard-coded first 16 outputs for seed %j',
    (seed) => {
      const rng = createRng(seed);

      const outputs = Array.from({ length: 16 }, () => rng.nextU32());

      expect(outputs).toEqual(GOLDEN_OUTPUTS[seed]);
    },
  );

  it.each(Object.keys(GOLDEN_OUTPUTS))(
    'agrees with an independent BigInt reference for seed %j',
    (seed) => {
      expect(referenceSfc32Outputs(seed, 12, 16)).toEqual(GOLDEN_OUTPUTS[seed]);
    },
  );

  it.each(['seed#1', 'attempt#3', 'Az09:_./#-', 'x'.repeat(64)])(
    'agrees with the BigInt reference over 100 outputs for seed %j',
    (seed) => {
      const rng = createRng(seed);

      const outputs = Array.from({ length: 100 }, () => rng.nextU32());

      expect(outputs).toEqual(referenceSfc32Outputs(seed, 12, 100));
    },
  );
});
