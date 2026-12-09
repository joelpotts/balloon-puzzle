import { describe, expect, it } from 'vitest';

import {
  averageTimeByWeekday,
  currentStreak,
  isDailyResults,
  maxStreak,
  solvedCount,
} from './dailyResults';
import type { DailyResult, DailyResults } from './dailyResults';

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

/** Results solved on the day for each date. */
function solvedOn(...dates: string[]): DailyResults {
  return Object.fromEntries(dates.map((date) => [date, result()]));
}

describe('currentStreak', () => {
  it('is 0 with no history', () => {
    expect(currentStreak({}, '2027-01-10')).toBe(0);
  });

  it('counts today when it is solved', () => {
    expect(currentStreak(solvedOn('2027-01-10'), '2027-01-10')).toBe(1);
  });

  it('counts back over consecutive days', () => {
    const results = solvedOn('2027-01-08', '2027-01-09', '2027-01-10');

    expect(currentStreak(results, '2027-01-10')).toBe(3);
  });

  it('continues from yesterday while today is unsolved', () => {
    const results = solvedOn('2027-01-08', '2027-01-09');

    expect(currentStreak(results, '2027-01-10')).toBe(2);
  });

  it('is broken by a gap', () => {
    const results = solvedOn('2027-01-07', '2027-01-09', '2027-01-10');

    expect(currentStreak(results, '2027-01-10')).toBe(2);
  });

  it('is 0 once a whole day was missed', () => {
    expect(currentStreak(solvedOn('2027-01-08'), '2027-01-10')).toBe(0);
  });

  it('ignores archive solves', () => {
    const results: DailyResults = {
      '2027-01-08': result({ completedOnDay: false }),
      '2027-01-09': result(),
      '2027-01-10': result(),
    };

    expect(currentStreak(results, '2027-01-10')).toBe(2);
  });

  it('ignores a result that is not solved', () => {
    const results: DailyResults = { '2027-01-10': result({ solved: false }) };

    expect(currentStreak(results, '2027-01-10')).toBe(0);
  });

  it('runs over a month boundary', () => {
    const results = solvedOn('2027-01-30', '2027-01-31', '2027-02-01');

    expect(currentStreak(results, '2027-02-01')).toBe(3);
  });

  it('runs over a year boundary', () => {
    const results = solvedOn('2027-12-30', '2027-12-31', '2028-01-01');

    expect(currentStreak(results, '2028-01-01')).toBe(3);
  });

  it('runs over a leap day', () => {
    const results = solvedOn('2028-02-28', '2028-02-29', '2028-03-01');

    expect(currentStreak(results, '2028-03-01')).toBe(3);
  });

  it('runs from 28 February to 1 March in a common year', () => {
    const results = solvedOn('2027-02-28', '2027-03-01');

    expect(currentStreak(results, '2027-03-01')).toBe(2);
  });
});

describe('maxStreak', () => {
  it('is 0 with no history', () => {
    expect(maxStreak({})).toBe(0);
  });

  it('finds the longest run, not the latest', () => {
    const results = solvedOn('2027-01-01', '2027-01-02', '2027-01-03', '2027-01-05', '2027-01-06');

    expect(maxStreak(results)).toBe(3);
  });

  it('ignores archive solves', () => {
    const results: DailyResults = {
      '2027-01-01': result(),
      '2027-01-02': result({ completedOnDay: false }),
      '2027-01-03': result(),
    };

    expect(maxStreak(results)).toBe(1);
  });

  it('runs over month, year and leap-day boundaries', () => {
    expect(maxStreak(solvedOn('2027-12-31', '2028-01-01', '2028-01-02'))).toBe(3);
    expect(maxStreak(solvedOn('2028-02-28', '2028-02-29', '2028-03-01'))).toBe(3);
    expect(maxStreak(solvedOn('2027-04-30', '2027-05-01'))).toBe(2);
  });

  it('does not depend on the order the dates were stored in', () => {
    expect(maxStreak(solvedOn('2027-01-03', '2027-01-01', '2027-01-02'))).toBe(3);
  });
});

describe('solvedCount', () => {
  it('counts solved results, archive solves included', () => {
    const results: DailyResults = {
      '2027-01-01': result(),
      '2027-01-02': result({ completedOnDay: false }),
      '2027-01-03': result({ solved: false }),
    };

    expect(solvedCount(results)).toBe(2);
  });
});

describe('averageTimeByWeekday', () => {
  it('averages per weekday, Monday first, with null where nothing was solved', () => {
    // 2027-01-04 and 2027-01-11 are Mondays; 2027-01-06 is a Wednesday.
    const results: DailyResults = {
      '2027-01-04': result({ timeMs: 60_000 }),
      '2027-01-11': result({ timeMs: 120_000 }),
      '2027-01-06': result({ timeMs: 30_000 }),
      '2027-01-07': result({ timeMs: 99_000, solved: false }),
    };

    expect(averageTimeByWeekday(results)).toEqual([90_000, null, 30_000, null, null, null, null]);
  });
});

describe('isDailyResults', () => {
  it('accepts an empty map and valid results', () => {
    expect(isDailyResults({})).toBe(true);
    expect(isDailyResults(solvedOn('2027-01-01'))).toBe(true);
  });

  it.each([
    ['null', null],
    ['an array', []],
    ['a bad date key', { tomorrow: result() }],
    ['an impossible date', { '2027-02-30': result() }],
    ['a missing field', { '2027-01-01': { solved: true } }],
    ['a negative time', { '2027-01-01': result({ timeMs: -1 }) }],
  ])('rejects %s', (_name, value) => {
    expect(isDailyResults(value)).toBe(false);
  });
});
