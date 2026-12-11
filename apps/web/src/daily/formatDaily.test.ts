import { describe, expect, it } from 'vitest';

import { dailyParams } from '@game/engine';

import {
  calendarDayLabel,
  difficultyDescription,
  difficultyLabel,
  formatDailyDate,
  formatLongDate,
  formatWeekdayDate,
} from './formatDaily';

describe('formatLongDate', () => {
  it('writes the weekday, day, month and year out in full', () => {
    expect(formatLongDate('2026-12-07')).toBe('Monday 7 December 2026');
  });
});

describe('calendarDayLabel', () => {
  it('writes the weekday, date, status and whether it is today', () => {
    expect(calendarDayLabel('2026-12-10', 'open', true)).toBe('Thursday 10 December: open, today');
    expect(calendarDayLabel('2026-12-09', 'solved-later', false)).toBe(
      'Wednesday 9 December: solved later',
    );
    expect(calendarDayLabel('2026-12-01', 'unavailable', false)).toBe(
      'Tuesday 1 December: no puzzle',
    );
  });
});

/** A week of dates, Monday 2027-01-04 to Sunday 2027-01-10, and whether the day is the harder half. */
const WEEK = [
  ['Monday', '2027-01-04', false],
  ['Tuesday', '2027-01-05', true],
  ['Wednesday', '2027-01-06', false],
  ['Thursday', '2027-01-07', true],
  ['Friday', '2027-01-08', false],
  ['Saturday', '2027-01-09', true],
  ['Sunday', '2027-01-10', true],
] as const;

describe('difficultyLabel', () => {
  it.each(WEEK)('%s: a trailing "+" is %s', (_day, date, isHarder) => {
    const label = difficultyLabel(dailyParams(date));

    expect(label.endsWith('+')).toBe(isHarder);
    expect(label).toMatch(/^\d+×\d+ · [A-Z][a-z]+\+?$/);
  });

  it('writes the size and the capitalised tier', () => {
    expect(difficultyLabel({ size: 8, tier: 'medium', minScore: 21 })).toBe('8×8 · Medium+');
    expect(difficultyLabel({ size: 6, tier: 'easy' })).toBe('6×6 · Easy');
  });

  it('shows only the size while the difficulty is not known', () => {
    expect(difficultyLabel({ size: 10 })).toBe('10×10');
    expect(difficultyLabel({ size: 10, tier: null })).toBe('10×10');
    expect(difficultyLabel({ size: 10, tier: 'unrated' })).toBe('10×10');
  });
});

describe('difficultyDescription', () => {
  it('says "harder half" for a score band', () => {
    expect(difficultyDescription({ size: 8, tier: 'medium', minScore: 21 })).toBe(
      '8 by 8, medium, harder half',
    );
  });

  it('leaves it out for the easier half and for unknown tiers', () => {
    expect(difficultyDescription({ size: 8, tier: 'medium' })).toBe('8 by 8, medium');
    expect(difficultyDescription({ size: 5 })).toBe('5 by 5');
  });
});

describe('formatDailyDate', () => {
  it('formats the weekday, day and month', () => {
    expect(formatDailyDate('2026-12-10')).toBe('Thu 10 Dec');
  });
});

describe('formatWeekdayDate', () => {
  it('writes the weekday in full and the month short', () => {
    expect(formatWeekdayDate('2026-12-10')).toBe('Thursday 10 Dec');
  });
});
