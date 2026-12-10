import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DAILY_KEY } from '../persistence/storage';
import { useDailyStore } from './dailyStore';
import type { DailyWin } from './dailyStore';

/** Local noon of a date: safe from time-zone edges. */
function noonOf(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year ?? 0, (month ?? 1) - 1, day, 12).getTime();
}

function win(
  date: string,
  completedAt: string = date,
  overrides: Partial<DailyWin> = {},
): DailyWin {
  return {
    date,
    completedAt: noonOf(completedAt),
    timeMs: 90_000,
    hintsUsed: 1,
    checksUsed: 2,
    ...overrides,
  };
}

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2027, 0, 5, 12));
  setActivePinia(createPinia());
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useDailyStore', () => {
  it('starts empty with no streak', () => {
    const daily = useDailyStore();

    expect(daily.results).toEqual({});
    expect(daily.todayResult).toBeNull();
    expect(daily.currentStreak).toBe(0);
  });

  it('records a win with the number, counters and completedOnDay', () => {
    const daily = useDailyStore();

    daily.recordWin(win('2027-01-05'));

    expect(daily.todayResult).toEqual({
      solved: true,
      timeMs: 90_000,
      hintsUsed: 1,
      checksUsed: 2,
      completedOnDay: true,
      number: 30, // 2027-01-05 counted from DAILY_EPOCH, 2026-12-07
    });
    expect(daily.currentStreak).toBe(1);
  });

  it('marks an archive solve as not completed on the day and leaves the streak alone', () => {
    const daily = useDailyStore();

    daily.recordWin(win('2027-01-03', '2027-01-05'));

    expect(daily.results['2027-01-03']?.completedOnDay).toBe(false);
    expect(daily.solvedCount).toBe(1);
    expect(daily.currentStreak).toBe(0);
    expect(daily.maxStreak).toBe(0);
  });

  it('keeps the first solved result when a later, worse one arrives', () => {
    const daily = useDailyStore();
    daily.recordWin(win('2027-01-05', '2027-01-05', { timeMs: 50_000 }));

    daily.recordWin(win('2027-01-05', '2027-01-06', { timeMs: 200_000, hintsUsed: 9 }));

    expect(daily.results['2027-01-05']).toMatchObject({
      timeMs: 50_000,
      hintsUsed: 1,
      completedOnDay: true,
    });
  });

  it('does not let a later archive replay of a day solved on the day change it', () => {
    const daily = useDailyStore();
    daily.recordWin(win('2027-01-04'));

    daily.recordWin(win('2027-01-04', '2027-01-05'));

    expect(daily.results['2027-01-04']?.completedOnDay).toBe(true);
  });

  it('keeps an unsolved today from breaking yesterday’s streak', () => {
    const daily = useDailyStore();
    daily.recordWin(win('2027-01-03'));
    daily.recordWin(win('2027-01-04'));

    expect(daily.todayResult).toBeNull();
    expect(daily.currentStreak).toBe(2);
  });

  it('persists to bp:v1:daily and reads it back', () => {
    useDailyStore().recordWin(win('2027-01-05'));

    setActivePinia(createPinia());

    expect(useDailyStore().results['2027-01-05']?.solved).toBe(true);
    expect(JSON.parse(localStorage.getItem(DAILY_KEY) ?? 'null')).toHaveProperty('2027-01-05');
  });

  it('starts empty when the stored value is corrupt', () => {
    localStorage.setItem(DAILY_KEY, '{not json');

    expect(useDailyStore().results).toEqual({});
  });

  it('starts empty when the stored value has the wrong shape', () => {
    localStorage.setItem(DAILY_KEY, JSON.stringify({ '2027-01-05': { solved: 'yes' } }));

    expect(useDailyStore().results).toEqual({});
  });
});
