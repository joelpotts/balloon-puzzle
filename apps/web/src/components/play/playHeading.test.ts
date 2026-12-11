import { describe, expect, it } from 'vitest';

import { playHeading, playMeta } from './playHeading';

describe('playHeading', () => {
  it('labels a daily with its number and short date, and keeps the schedule slot', () => {
    // 2026-12-10 is a Thursday: 8×8 medium, harder half.
    const heading = playHeading('2026-12-10', 8, null);

    expect(heading.label).toBe('Daily #4');
    expect(heading.title).toBe('Thu 10 Dec');
    expect(heading.desktopTitle).toBe('Thursday 10 Dec');
    expect(heading.difficulty).toMatchObject({ size: 8, tier: 'medium' });
    expect(heading.difficulty.minScore).toBeDefined();
  });

  it('labels another puzzle "Puzzle" with its size', () => {
    const heading = playHeading(null, 5, null);

    expect(heading).toEqual({
      label: 'Puzzle',
      title: '5×5',
      desktopTitle: '5×5',
      difficulty: { size: 5, tier: null },
    });
  });

  it('carries the analysed tier of another puzzle', () => {
    expect(playHeading(null, 5, 'medium').difficulty.tier).toBe('medium');
  });
});

describe('playMeta', () => {
  it('joins the label, difficulty and streak of a daily', () => {
    const meta = playMeta(playHeading('2026-12-10', 8, null), 1);

    expect(meta.text).toBe('Daily #4 · 8×8 · Medium+ · 1-day streak');
    expect(meta.spoken).toBe('Daily #4, 8 by 8, medium, harder half, 1-day streak');
  });

  it('leaves the streak out when there is none to show', () => {
    expect(playMeta(playHeading(null, 5, 'medium'), null).text).toBe('Puzzle · 5×5 · Medium');
  });
});
