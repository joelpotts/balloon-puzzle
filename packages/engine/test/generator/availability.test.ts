import { describe, expect, it } from 'vitest';

import { OFFERED, isOffered } from '../../src/index.js';
import type { Tier } from '../../src/index.js';

describe('OFFERED', () => {
  it('lists the BP-21 calibration result: everything at 6-12, only easy and medium at 5', () => {
    expect(OFFERED).toEqual({
      5: ['easy', 'medium'],
      6: ['easy', 'medium', 'hard', 'expert'],
      7: ['easy', 'medium', 'hard', 'expert'],
      8: ['easy', 'medium', 'hard', 'expert'],
      9: ['easy', 'medium', 'hard', 'expert'],
      10: ['easy', 'medium', 'hard', 'expert'],
      11: ['easy', 'medium', 'hard', 'expert'],
      12: ['easy', 'medium', 'hard', 'expert'],
    });
  });

  it('is frozen, down to each tier list', () => {
    expect(Object.isFrozen(OFFERED)).toBe(true);
    expect(Object.values(OFFERED).every((tiers) => Object.isFrozen(tiers))).toBe(true);
  });
});

describe('isOffered', () => {
  it.each<[number, Tier, boolean]>([
    [5, 'easy', true],
    [5, 'medium', true],
    [5, 'hard', false],
    [5, 'expert', false],
    [6, 'expert', true],
    [12, 'easy', true],
    [12, 'expert', true],
    [4, 'easy', false],
    [13, 'easy', false],
    [5.5, 'easy', false],
  ])('says size %d %s is offered: %s', (size, tier, expected) => {
    expect(isOffered(size, tier)).toBe(expected);
  });
});
