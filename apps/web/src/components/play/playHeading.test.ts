import { describe, expect, it } from 'vitest';

import { playHeading } from './playHeading';

describe('playHeading', () => {
  it('labels a daily with its number and short date, and keeps the schedule slot', () => {
    // 2026-12-10 is a Thursday: 8×8 medium, harder half.
    const heading = playHeading('2026-12-10', 8, null);

    expect(heading.label).toBe('Daily #4');
    expect(heading.title).toBe('Thu 10 Dec');
    expect(heading.difficulty).toMatchObject({ size: 8, tier: 'medium' });
    expect(heading.difficulty.minScore).toBeDefined();
  });

  it('labels another puzzle "Puzzle" with its size', () => {
    const heading = playHeading(null, 5, null);

    expect(heading).toEqual({ label: 'Puzzle', title: '5×5', difficulty: { size: 5, tier: null } });
  });

  it('carries the analysed tier of another puzzle', () => {
    expect(playHeading(null, 5, 'medium').difficulty.tier).toBe('medium');
  });
});
