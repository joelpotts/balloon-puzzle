import { dailyParams } from '@game/engine';
import { describe, expect, it } from 'vitest';

import { difficultyLabel } from './formatDaily';
import { weekdaySchedule } from './weekdaySchedule';

/** One real week of dates, Monday first. */
const WEEK = [
  '2026-12-07',
  '2026-12-08',
  '2026-12-09',
  '2026-12-10',
  '2026-12-11',
  '2026-12-12',
  '2026-12-13',
];

describe('weekdaySchedule', () => {
  it('lists the size and difficulty dailyParams gives each weekday, Monday first', () => {
    expect(weekdaySchedule()).toEqual(WEEK.map((date) => difficultyLabel(dailyParams(date))));
  });

  it('marks the harder-half days with a plus', () => {
    const labels = weekdaySchedule();

    expect(labels).toHaveLength(7);
    expect(labels[1]).toMatch(/\+$/);
    expect(labels[0]).not.toMatch(/\+$/);
  });
});
