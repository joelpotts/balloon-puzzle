import { weekdayOf } from '@game/engine';
import { describe, expect, it } from 'vitest';

import { weekGlyphs } from '../share/dailyShare';
import type { DailyResult, DailyResults } from './dailyResults';
import { weekStrip } from './weekStrip';

// 2027-01-04 is a Monday, so the week is Jan 4 (Mon) to Jan 10 (Sun).
const THURSDAY = '2027-01-07';

function result(overrides: Partial<DailyResult> = {}): DailyResult {
  return {
    solved: true,
    timeMs: 60_000,
    hintsUsed: 0,
    checksUsed: 0,
    completedOnDay: true,
    number: 1,
    ...overrides,
  };
}

const RESULTS: DailyResults = {
  '2027-01-04': result({ solved: false, completedOnDay: false }),
  '2027-01-05': result({ completedOnDay: false }),
  '2027-01-06': result(),
  [THURSDAY]: result(),
};

describe('weekStrip', () => {
  it('lists Monday to Sunday with the story labels', () => {
    expect(weekStrip(THURSDAY, RESULTS).map((day) => day.label)).toEqual([
      'Monday: missed',
      'Tuesday: solved later, not on the day',
      'Wednesday: solved on the day',
      'Thursday, today: solved',
      'Friday: not yet',
      'Saturday: not yet',
      'Sunday: not yet',
    ]);
  });

  it('shows the weekday letters', () => {
    const letters = weekStrip(THURSDAY, RESULTS).map((day) => day.letter);
    expect(letters.join('')).toBe('MTWTFSS');
  });

  it('marks only the given today', () => {
    const days = weekStrip(THURSDAY, RESULTS, '2027-01-08');
    expect(days.filter((day) => day.isToday).map((day) => day.date)).toEqual(['2027-01-08']);
    expect(days[4]?.label).toBe('Friday, today: not yet');
    expect(days[3]?.label).toBe('Thursday: solved on the day');
  });

  it('marks no day as today when today is in another week', () => {
    expect(weekStrip(THURSDAY, RESULTS, '2027-02-01').some((day) => day.isToday)).toBe(false);
  });

  it('works on a Sunday and across a month boundary', () => {
    const days = weekStrip('2027-01-31', {});
    expect(days[0]?.date).toBe('2027-01-25');
    expect(days[6]?.date).toBe('2027-01-31');
  });

  it('agrees with weekGlyphs for the same data', () => {
    const glyphs = { solved: 'S', unsolved: 'U', hint: 'H' };
    for (const date of ['2027-01-04', '2027-01-05', THURSDAY, '2027-01-10']) {
      const fromStrip = weekStrip(date, RESULTS)
        .map((day) => (day.status === 'solved-on-day' ? glyphs.solved : glyphs.unsolved))
        .join('');
      expect(fromStrip).toBe(weekGlyphs(date, weekdayOf(date), RESULTS, glyphs));
    }
  });
});
