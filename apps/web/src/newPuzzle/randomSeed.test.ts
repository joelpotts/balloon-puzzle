import { describe, expect, it } from 'vitest';

import { randomSeed } from './randomSeed';

describe('randomSeed', () => {
  it('is 8 characters from [A-Za-z0-9]', () => {
    for (let run = 0; run < 50; run++) {
      expect(randomSeed()).toMatch(/^[A-Za-z0-9]{8}$/);
    }
  });

  it('differs between calls', () => {
    expect(randomSeed()).not.toBe(randomSeed());
  });
});
