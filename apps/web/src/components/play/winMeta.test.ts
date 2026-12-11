import { describe, expect, it } from 'vitest';

import { playHeading } from './playHeading';
import { winMeta } from './winMeta';

describe('winMeta', () => {
  it('names the daily, its date and its difficulty', () => {
    // 2026-12-10 is a Thursday, one of the harder-half days.
    const heading = playHeading('2026-12-10', 0, null);

    expect(winMeta(heading, true)).toMatch(/^Daily #\d+ · Thu 10 Dec · \d+×\d+ · \w+\+?$/);
  });

  it('shows the size and tier of other puzzles', () => {
    expect(winMeta(playHeading(null, 5, 'medium'), false)).toBe('5×5 · Medium');
  });

  it('leaves the tier out when it is not known', () => {
    expect(winMeta(playHeading(null, 5, null), false)).toBe('5×5');
  });
});
