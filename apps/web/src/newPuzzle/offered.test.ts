import { describe, expect, it } from 'vitest';

import { isOffered } from './offered';

describe('isOffered (engine OFFERED table)', () => {
  it('leaves out 5×5 hard and expert', () => {
    expect(isOffered(5, 'easy')).toBe(true);
    expect(isOffered(5, 'medium')).toBe(true);
    expect(isOffered(5, 'hard')).toBe(false);
    expect(isOffered(5, 'expert')).toBe(false);
  });

  it('offers every tier from 6×6 to 12×12', () => {
    for (let size = 6; size <= 12; size++) {
      for (const tier of ['easy', 'medium', 'hard', 'expert'] as const) {
        expect(isOffered(size, tier), `${size} ${tier}`).toBe(true);
      }
    }
  });
});
