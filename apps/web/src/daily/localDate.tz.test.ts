import { afterEach, describe, expect, it, vi } from 'vitest';

import { currentStreak, maxStreak } from './dailyResults';
import type { DailyResult, DailyResults } from './dailyResults';
import { localDateOf, todayLocal } from './localDate';

/** POSIX-style zone names: `Etc/GMT-1` is UTC+1 and `Etc/GMT+8` is UTC−8. */
const UTC_PLUS_ONE = 'Etc/GMT-1';
const UTC_MINUS_EIGHT = 'Etc/GMT+8';
const AMSTERDAM = 'Europe/Amsterdam';

function solvedOnDay(): DailyResult {
  return {
    solved: true,
    timeMs: 1000,
    hintsUsed: 0,
    checksUsed: 0,
    completedOnDay: true,
    number: 1,
  };
}

afterEach(() => {
  vi.useRealTimers();
  process.env.TZ = AMSTERDAM;
});

describe('the test environment', () => {
  it('runs in Europe/Amsterdam by default', () => {
    // January is UTC+1 and July is UTC+2, so both offsets prove the zone has DST.
    expect(new Date(2027, 0, 15, 12).getTimezoneOffset()).toBe(-60);
    expect(new Date(2027, 6, 15, 12).getTimezoneOffset()).toBe(-120);
  });
});

describe('todayLocal', () => {
  it.each([
    ['UTC+1', UTC_PLUS_ONE],
    ['UTC−8', UTC_MINUS_EIGHT],
  ])('rolls over at local midnight in %s', (_name, zone) => {
    process.env.TZ = zone;
    vi.useFakeTimers();

    vi.setSystemTime(new Date(2027, 0, 31, 23, 59));
    const beforeMidnight = todayLocal();
    vi.setSystemTime(new Date(2027, 1, 1, 0, 1));
    const afterMidnight = todayLocal();

    expect(beforeMidnight).toBe('2027-01-31');
    expect(afterMidnight).toBe('2027-02-01');
  });

  it('differs from the UTC date at 23:59 in UTC−8 (why toISOString is not used)', () => {
    process.env.TZ = UTC_MINUS_EIGHT;
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 0, 31, 23, 59));

    expect(new Date().toISOString().slice(0, 10)).toBe('2027-02-01');
    expect(todayLocal()).toBe('2027-01-31');
  });

  it('differs from the UTC date at 00:01 in UTC+1', () => {
    process.env.TZ = UTC_PLUS_ONE;
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 1, 1, 0, 1));

    expect(new Date().toISOString().slice(0, 10)).toBe('2027-01-31');
    expect(todayLocal()).toBe('2027-02-01');
  });

  it('pads single-digit months and days', () => {
    expect(localDateOf(new Date(2027, 2, 5, 12))).toBe('2027-03-05');
  });
});

describe('streaks across a daylight-saving change (Europe/Amsterdam)', () => {
  /** The clocks went forward on 2027-03-28 and back on 2027-10-31. */
  function runOf(first: string, days: number): DailyResults {
    const results: DailyResults = {};
    const start = new Date(`${first}T12:00:00Z`);
    for (let offset = 0; offset < days; offset++) {
      const day = new Date(start.getTime() + offset * 86_400_000);
      results[day.toISOString().slice(0, 10)] = solvedOnDay();
    }
    return results;
  }

  it('counts a week that spans the spring change as one run', () => {
    const results = runOf('2027-03-25', 7);

    expect(maxStreak(results)).toBe(7);
    expect(currentStreak(results, '2027-03-31')).toBe(7);
  });

  it('counts a week that spans the autumn change as one run', () => {
    const results = runOf('2027-10-28', 7);

    expect(maxStreak(results)).toBe(7);
    expect(currentStreak(results, '2027-11-03')).toBe(7);
  });

  it('reads the local date correctly on the 23-hour and 25-hour days', () => {
    expect(localDateOf(new Date(2027, 2, 28, 23, 30))).toBe('2027-03-28');
    expect(localDateOf(new Date(2027, 2, 29, 0, 30))).toBe('2027-03-29');
    expect(localDateOf(new Date(2027, 9, 31, 23, 30))).toBe('2027-10-31');
    expect(localDateOf(new Date(2027, 10, 1, 0, 30))).toBe('2027-11-01');
  });
});
