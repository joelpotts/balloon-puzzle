import { describe, expect, it } from 'vitest';

import { monthIndexOf, monthName, monthNavLabels, yearAndMonthOf } from './monthNav';

describe('monthNav', () => {
  it('turns a date into a month index and back', () => {
    const index = monthIndexOf('2026-12-10');

    expect(yearAndMonthOf(index)).toEqual({ year: 2026, month: 12 });
    expect(yearAndMonthOf(index + 1)).toEqual({ year: 2027, month: 1 });
    expect(monthName(index - 1)).toBe('November 2026');
  });

  it('names the month each button leads to', () => {
    const first = monthIndexOf('2026-12-07');
    const latest = monthIndexOf('2027-02-03');

    expect(monthNavLabels(first + 1, first, latest)).toEqual({
      previous: 'Previous month, December 2026',
      next: 'Next month, February 2027',
    });
  });

  it('explains a button with nowhere to go', () => {
    const first = monthIndexOf('2026-12-07');

    expect(monthNavLabels(first, first, first)).toEqual({
      previous: 'Previous month, none before December 2026',
      next: 'Next month, not yet',
    });
  });
});
