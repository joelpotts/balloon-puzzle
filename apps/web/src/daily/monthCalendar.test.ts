import { describe, expect, it } from 'vitest';

import type { DailyResult, DailyResults } from './dailyResults';
import { buildMonthCalendar } from './monthCalendar';
import type { CalendarDay } from './monthCalendar';

function result(completedOnDay: boolean): DailyResult {
  return { solved: true, timeMs: 1, hintsUsed: 0, checksUsed: 0, completedOnDay, number: 1 };
}

function days(input: Parameters<typeof buildMonthCalendar>[0]): CalendarDay[] {
  return buildMonthCalendar(input)
    .flat()
    .filter((day): day is CalendarDay => day !== null);
}

describe('buildMonthCalendar', () => {
  it('starts weeks on Monday and pads with blanks', () => {
    // 1 January 2027 is a Friday.
    const weeks = buildMonthCalendar({
      year: 2027,
      month: 1,
      results: {},
      today: '2027-01-20',
      first: '2027-01-01',
    });

    expect(weeks[0]?.map((day) => day?.dayOfMonth ?? null)).toEqual([
      null,
      null,
      null,
      null,
      1,
      2,
      3,
    ]);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
  });

  it('has 29 days in February of a leap year and 28 otherwise', () => {
    const base = { results: {}, today: '2030-01-01', first: '2027-01-01', month: 2 };

    expect(days({ ...base, year: 2028 })).toHaveLength(29);
    expect(days({ ...base, year: 2027 })).toHaveLength(28);
  });

  it('marks solved-on-day, solved-later, missed, open and unavailable days', () => {
    const results: DailyResults = {
      '2027-01-02': result(true),
      '2027-01-03': result(false),
    };

    const byDate = Object.fromEntries(
      days({ year: 2027, month: 1, results, today: '2027-01-05', first: '2027-01-01' }).map(
        (day) => [day.date, day.status],
      ),
    );

    expect(byDate['2027-01-01']).toBe('missed');
    expect(byDate['2027-01-02']).toBe('solved-on-day');
    expect(byDate['2027-01-03']).toBe('solved-later');
    expect(byDate['2027-01-04']).toBe('missed');
    expect(byDate['2027-01-05']).toBe('open');
    expect(byDate['2027-01-06']).toBe('unavailable');
  });

  it('makes only the days from the first daily to today playable', () => {
    const playable = days({
      year: 2027,
      month: 1,
      results: {},
      today: '2027-01-05',
      first: '2027-01-03',
    })
      .filter((day) => day.isPlayable)
      .map((day) => day.date);

    expect(playable).toEqual(['2027-01-03', '2027-01-04', '2027-01-05']);
  });
});
