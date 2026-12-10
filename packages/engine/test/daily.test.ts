/// <reference types="node" />
// The engine test tsconfig has no Node types; this file needs them only to read NIGHTLY.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  DAILY_EPOCH,
  DAILY_SCHEDULE,
  addDays,
  buildBoard,
  countSolutions,
  daysBetween,
  dailyNumber,
  dailyParams,
  dailySeed,
  generate,
  isIsoDate,
  isOffered,
  weekdayOf,
} from '../src/index.js';

const PROPERTY_OPTIONS = { seed: 42, numRuns: 200 };
/** Sunday's 10×10 expert can take a few seconds when the machine is busy. */
const DAILY_GENERATE_TIMEOUT_MS = 30_000;
/** Offsets from 2000-01-01 that keep a date and a shift of up to 1000 days inside 2000–2199. */
const SAFE_OFFSET_MIN_DAYS = 3700;
const SAFE_OFFSET_MAX_DAYS = 66000;
const MAX_SHIFT_DAYS = 1000;
/** PLAN §7.1: the year-ahead check. Days from `DAILY_EPOCH`, inclusive. */
const NIGHTLY_DAY_COUNT = 400;
const NIGHTLY_TIMEOUT_MS = 3_600_000;
const EPOCH_RUN_MAX_DAYS = 20000;
const BEFORE_EPOCH_MAX_DAYS = 9000;
/** Weekdays whose daily asks for the upper half of the scores (PLAN §7.4). */
const UPPER_HALF_WEEKDAYS: readonly number[] = [2, 4, 6, 7];

/** A valid date between 2010 and 2190, away from both ends of the supported range. */
const isoDateArbitrary = fc
  .integer({ min: SAFE_OFFSET_MIN_DAYS, max: SAFE_OFFSET_MAX_DAYS })
  .map((offset) => addDays('2000-01-01', offset));

describe('isIsoDate', () => {
  it.each(['2026-12-09', '2000-01-01', '2199-12-31', '2028-02-29'])('accepts %s', (isoDate) => {
    expect(isIsoDate(isoDate)).toBe(true);
  });

  it.each([
    ['2027-02-29', 'not a leap year'],
    ['2026-13-01', 'month 13'],
    ['2026-00-10', 'month 0'],
    ['2026-04-31', 'April has 30 days'],
    ['2026-12-00', 'day 0'],
    ['2026-1-01', 'month not zero-padded'],
    ['2026-12-09T00:00', 'has a time part'],
    ['2026/12/09', 'wrong separator'],
    [' 2026-12-09', 'leading space'],
    ['1999-12-31', 'before 2000'],
    ['2200-01-01', 'after 2199'],
    ['', 'empty string'],
  ])('rejects %j (%s)', (isoDate) => {
    expect(isIsoDate(isoDate)).toBe(false);
  });

  it('accepts 2100-02-28 but rejects 2100-02-29, since 2100 is not a leap year', () => {
    expect(isIsoDate('2100-02-28')).toBe(true);
    expect(isIsoDate('2100-02-29')).toBe(false);
  });
});

describe('weekdayOf', () => {
  it('gives the weekdays named in the story', () => {
    expect(weekdayOf('2026-12-09')).toBe(3);
    expect(weekdayOf('2027-01-01')).toBe(5);
    expect(weekdayOf('2000-01-01')).toBe(6);
  });

  it.each([
    ['2026-12-07', 1],
    ['2026-12-08', 2],
    ['2026-12-09', 3],
    ['2026-12-10', 4],
    ['2026-12-11', 5],
    ['2026-12-12', 6],
    ['2026-12-13', 7],
  ])('numbers %s as weekday %i (Monday = 1)', (isoDate, weekday) => {
    expect(weekdayOf(isoDate)).toBe(weekday);
  });

  it('throws a RangeError naming weekdayOf for an invalid date', () => {
    expect(() => weekdayOf('2027-02-29')).toThrow(RangeError);
    expect(() => weekdayOf('2027-02-29')).toThrow(/weekdayOf/);
  });

  it('advances by one weekday per day, wrapping from Sunday to Monday', () => {
    fc.assert(
      fc.property(isoDateArbitrary, (isoDate) => {
        const next = addDays(isoDate, 1);
        expect(weekdayOf(next)).toBe((weekdayOf(isoDate) % 7) + 1);
      }),
      PROPERTY_OPTIONS,
    );
  });
});

describe('addDays and daysBetween', () => {
  it('crosses the leap day in 2028', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-02-29', 1)).toBe('2028-03-01');
  });

  it('crosses a year boundary and goes back over a non-leap February', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('returns the same date for n = 0', () => {
    expect(addDays('2026-12-09', 0)).toBe('2026-12-09');
  });

  it('gives a day count that is negative when the second date is earlier', () => {
    expect(daysBetween('2026-12-09', '2026-12-09')).toBe(0);
    expect(daysBetween('2027-01-01', '2026-12-31')).toBe(-1);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
  });

  it('throws a RangeError when the result leaves 2000–2199', () => {
    expect(() => addDays('2199-12-31', 1)).toThrow(RangeError);
    expect(() => addDays('2000-01-01', -1)).toThrow(RangeError);
  });

  it('throws a RangeError for an unsafe step count', () => {
    expect(() => addDays('2026-12-09', Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
    expect(() => addDays('2026-12-09', 1.5)).toThrow(RangeError);
  });

  it('throws a RangeError for an invalid start date', () => {
    expect(() => addDays('2027-02-29', 1)).toThrow(RangeError);
    expect(() => daysBetween('2027-02-29', '2027-03-01')).toThrow(RangeError);
  });

  it('is the inverse of daysBetween for any date and shift', () => {
    fc.assert(
      fc.property(
        isoDateArbitrary,
        fc.integer({ min: -MAX_SHIFT_DAYS, max: MAX_SHIFT_DAYS }),
        (isoDate, shift) => {
          const shifted = addDays(isoDate, shift);
          expect(daysBetween(isoDate, shifted)).toBe(shift);
        },
      ),
      PROPERTY_OPTIONS,
    );
  });

  it('always returns a valid ISO date', () => {
    fc.assert(
      fc.property(
        isoDateArbitrary,
        fc.integer({ min: -MAX_SHIFT_DAYS, max: MAX_SHIFT_DAYS }),
        (isoDate, shift) => {
          expect(isIsoDate(addDays(isoDate, shift))).toBe(true);
        },
      ),
      PROPERTY_OPTIONS,
    );
  });
});

describe('dailySeed', () => {
  it('is "daily:" followed by the date', () => {
    expect(dailySeed('2026-12-09')).toBe('daily:2026-12-09');
  });

  it('throws a RangeError for a date that is not valid ISO', () => {
    expect(() => dailySeed('2026-02-30')).toThrow(RangeError);
    expect(() => dailySeed('2026-02-30')).toThrow(/dailySeed/);
  });
});

describe('dailyNumber', () => {
  it('numbers the epoch as 1', () => {
    expect(dailyNumber(DAILY_EPOCH)).toBe(1);
  });

  it('counts consecutive days from the epoch', () => {
    expect(dailyNumber('2026-12-08')).toBe(2);
    expect(dailyNumber('2027-01-02')).toBe(27);
    expect(dailyNumber('2027-02-01')).toBe(57);
  });

  it('throws a RangeError for the day before the epoch', () => {
    expect(() => dailyNumber('2026-12-06')).toThrow(RangeError);
    expect(() => dailyNumber('2026-12-06')).toThrow(/DAILY_EPOCH/);
  });

  it('throws a RangeError for an invalid date', () => {
    expect(() => dailyNumber('2027-02-30')).toThrow(RangeError);
  });

  it('is one more than the day count from the epoch, for every day after it', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: EPOCH_RUN_MAX_DAYS }), (offset) => {
        const isoDate = addDays(DAILY_EPOCH, offset);
        expect(dailyNumber(isoDate)).toBe(offset + 1);
      }),
      PROPERTY_OPTIONS,
    );
  });

  it('throws for every day before the epoch', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: BEFORE_EPOCH_MAX_DAYS }), (offset) => {
        const isoDate = addDays(DAILY_EPOCH, -offset);
        expect(() => dailyNumber(isoDate)).toThrow(RangeError);
      }),
      PROPERTY_OPTIONS,
    );
  });
});

describe('dailyParams', () => {
  it.each([
    ['2026-12-07', { size: 6, tier: 'easy', weekday: 1 }],
    ['2026-12-08', { size: 7, tier: 'easy', minScore: 11, weekday: 2 }],
    ['2026-12-09', { size: 7, tier: 'medium', weekday: 3 }],
    ['2026-12-10', { size: 8, tier: 'medium', minScore: 21, weekday: 4 }],
    ['2026-12-11', { size: 9, tier: 'hard', weekday: 5 }],
    ['2026-12-12', { size: 10, tier: 'hard', minScore: 56, weekday: 6 }],
    ['2026-12-13', { size: 10, tier: 'expert', minScore: 127, weekday: 7 }],
  ])('gives the PLAN §7.4 schedule with the BP-21 score bands for %s', (isoDate, expected) => {
    expect(dailyParams(isoDate)).toEqual(expected);
  });

  it('has a score band on exactly the PLAN §7.4 "upper half" days (Tue, Thu, Sat, Sun)', () => {
    fc.assert(
      fc.property(isoDateArbitrary, (isoDate) => {
        const params = dailyParams(isoDate);
        expect('minScore' in params).toBe(UPPER_HALF_WEEKDAYS.includes(params.weekday));
      }),
      PROPERTY_OPTIONS,
    );
  });

  it('only schedules size and tier combinations the app offers', () => {
    for (const slot of Object.values(DAILY_SCHEDULE)) {
      expect(isOffered(slot.size, slot.tier)).toBe(true);
    }
  });

  it('gives parameters that generate accepts, for a Monday', () => {
    const monday = '2026-12-07';
    const result = generate(dailySeed(monday), dailyParams(monday));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.puzzle.size).toBe(6);
      expect(result.value.grade.tier).toBe('easy');
    }
  });

  // A score band that `generate` can't reach would otherwise only show up when a player opens that day.
  it.each([1, 2, 3, 4, 5, 6, 7])(
    'generates a puzzle in band for weekday %i',
    (weekday) => {
      // 2027-01-04 is a Monday; the next six days cover the rest of the week.
      const date = addDays('2027-01-04', weekday - 1);
      const params = dailyParams(date);
      const result = generate(dailySeed(date), params);

      expect(params.weekday).toBe(weekday);
      expect(result.ok, result.ok ? '' : result.error.message).toBe(true);
      if (result.ok) {
        expect(result.value.grade.tier).toBe(params.tier);
        expect(result.value.grade.score).toBeGreaterThanOrEqual(params.minScore ?? 0);
      }
    },
    DAILY_GENERATE_TIMEOUT_MS,
  );
});

// PLAN §7.1: nobody sees a day before the players do, so every daily of the first year (and a
// bit) is generated here and must be unique and inside its weekday's tier and score band.
describe.skipIf(!process.env.NIGHTLY)('every daily of the first 400 days', () => {
  it(
    'generates, is unique, and is in its weekday band',
    () => {
      for (let offset = 0; offset < NIGHTLY_DAY_COUNT; offset++) {
        const date = addDays(DAILY_EPOCH, offset);
        const params = dailyParams(date);
        const result = generate(dailySeed(date), params);

        expect(result.ok, `${date}: ${result.ok ? '' : result.error.message}`).toBe(true);
        if (!result.ok) {
          return;
        }
        const { grade, puzzle } = result.value;
        expect(grade.tier, date).toBe(params.tier);
        expect(grade.score, date).toBeGreaterThanOrEqual(params.minScore ?? 0);
        expect(countSolutions(buildBoard(puzzle), 2).count, `${date} is unique`).toBe(1);
      }
    },
    NIGHTLY_TIMEOUT_MS,
  );
});
