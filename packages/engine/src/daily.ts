import type { GenerateParams } from './generator/generate.js';
import type { Tier } from './types.js';

/**
 * First day of the daily numbering: `dailyNumber(DAILY_EPOCH) === 1`.
 * OPEN-QUESTION Q9: launch date; placeholder until the launch date is decided.
 */
export const DAILY_EPOCH = '2027-01-01';

/** Generator parameters for one day, plus its weekday (1 = Monday ... 7 = Sunday). PLAN.md §7.4. */
export interface DailyParams extends GenerateParams {
  weekday: 1 | 2 | 3 | 4 | 5 | 6 | 7;
}

/** One weekday's row of the daily schedule. `minScore` is the lower bound of the score band. */
export interface DailySlot {
  size: number;
  tier: Tier;
  minScore?: number;
}

/**
 * Daily schedule (PLAN.md §7.4), keyed by weekday (1 = Monday ... 7 = Sunday).
 * Changing this table changes generator output for dailies, so it must bump `GENERATOR_VERSION`
 * (see the generator-version-bump skill).
 */
export const DAILY_SCHEDULE: Record<DailyParams['weekday'], DailySlot> = {
  1: { size: 6, tier: 'easy' },
  // TODO(BP-21): minScore for the upper half (p50 of this size and tier).
  2: { size: 7, tier: 'easy' },
  3: { size: 7, tier: 'medium' },
  // TODO(BP-21): minScore for the upper half (p50 of this size and tier).
  4: { size: 8, tier: 'medium' },
  5: { size: 9, tier: 'hard' },
  // TODO(BP-21): minScore for the upper half (p50 of this size and tier).
  6: { size: 10, tier: 'hard' },
  // TODO(BP-21): minScore for the upper half (p50 of this size and tier).
  7: { size: 10, tier: 'expert' },
};

/** Supported years. The calendar arithmetic below is only checked for these. */
const FIRST_YEAR = 2000;
const LAST_YEAR = 2199;
const MONTHS_PER_YEAR = 12;
const FEBRUARY = 2;
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;
const LEAP_YEAR_FEBRUARY_DAYS = 29;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATE_PAD_LENGTH = 2;
const ISO_YEAR_PAD_LENGTH = 4;

/*
 * Howard Hinnant's "days from civil" and "civil from days" algorithms, for the proleptic
 * Gregorian calendar. They use integer arithmetic only, so every platform gets the same answer.
 * The algorithm counts years from March, so a "March-based month" runs March = 0 ... February = 11.
 */
const YEARS_PER_400 = 400;
const DAYS_PER_400_YEARS = 146097;
const DAYS_PER_YEAR = 365;
const DAYS_FROM_0000_03_01_TO_1970_01_01 = 719468;
const DAYS_PER_4_YEARS = 1460;
const DAYS_PER_100_YEARS = 36524;
const CENTURY_LEAP_DAY_CORRECTION_DIVISOR = 146096;
const MARCH_BASED_MONTH_OFFSET = 9;
const MARCH_BASED_MONTH_LENGTH_FACTOR = 153;
const MARCH_BASED_MONTH_LENGTH_ROUNDING = 2;
const MARCH_BASED_MONTH_LENGTH_DIVISOR = 5;
const FIRST_JANUARY_BASED_MARCH_MONTH = 10;
const JANUARY_FEBRUARY_MONTH_SHIFT = 9;
const MARCH_MONTH_SHIFT = 3;

/*
 * 1970-01-01 was a Thursday. With Monday as index 0 that is index 3, so adding 3 before the
 * remainder mod 7 gives a Monday-first index. Weekday numbers are that index plus 1.
 */
const THURSDAY_INDEX_OF_EPOCH = 3;
const DAYS_PER_WEEK = 7;

/** A calendar date with a 1-based month and day. */
interface CivilDate {
  year: number;
  month: number;
  day: number;
}

/** True when `year` is a leap year in the proleptic Gregorian calendar. */
function isLeapYear(year: number): boolean {
  const isDivisibleBy4 = year % 4 === 0;
  const isDivisibleBy100 = year % 100 === 0;
  return isDivisibleBy4 && (!isDivisibleBy100 || year % YEARS_PER_400 === 0);
}

/** Number of days in `month` (1-based) of `year`. */
function daysInMonth(year: number, month: number): number {
  if (month === FEBRUARY && isLeapYear(year)) {
    return LEAP_YEAR_FEBRUARY_DAYS;
  }
  return DAYS_IN_MONTH[month - 1] ?? 0;
}

/**
 * Parses a strict `YYYY-MM-DD` string naming a real date in the supported years.
 * Returns `undefined` for anything else.
 */
function parseIsoDate(isoDate: string): CivilDate | undefined {
  const match = ISO_DATE_PATTERN.exec(isoDate);
  if (match === null) {
    return undefined;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const isSupportedYear = year >= FIRST_YEAR && year <= LAST_YEAR;
  const isMonthValid = month >= 1 && month <= MONTHS_PER_YEAR;
  if (!isSupportedYear || !isMonthValid || day < 1 || day > daysInMonth(year, month)) {
    return undefined;
  }
  return { year, month, day };
}

/** Like `parseIsoDate`, but throws a `RangeError` that names the calling function. */
function requireIsoDate(functionName: string, isoDate: string): CivilDate {
  const civil = parseIsoDate(isoDate);
  if (civil === undefined) {
    throw new RangeError(
      `${functionName}: "${isoDate}" is not a YYYY-MM-DD date from ${FIRST_YEAR} to ${LAST_YEAR}`,
    );
  }
  return civil;
}

/** Days since 1970-01-01 for a valid civil date (negative before that day). */
function civilToDays(civil: CivilDate): number {
  const isJanuaryOrFebruary = civil.month <= FEBRUARY;
  const marchBasedYear = isJanuaryOrFebruary ? civil.year - 1 : civil.year;
  const era = Math.floor(marchBasedYear / YEARS_PER_400);
  const yearOfEra = marchBasedYear - era * YEARS_PER_400;
  const marchBasedMonth = (civil.month + MARCH_BASED_MONTH_OFFSET) % MONTHS_PER_YEAR;
  const dayOfMarchBasedYear =
    Math.floor(
      (MARCH_BASED_MONTH_LENGTH_FACTOR * marchBasedMonth + MARCH_BASED_MONTH_LENGTH_ROUNDING) /
        MARCH_BASED_MONTH_LENGTH_DIVISOR,
    ) +
    civil.day -
    1;
  const dayOfEra =
    yearOfEra * DAYS_PER_YEAR +
    Math.floor(yearOfEra / 4) -
    Math.floor(yearOfEra / 100) +
    dayOfMarchBasedYear;
  return era * DAYS_PER_400_YEARS + dayOfEra - DAYS_FROM_0000_03_01_TO_1970_01_01;
}

/** The civil date that is `days` days after 1970-01-01. Inverse of `civilToDays`. */
function daysToCivil(days: number): CivilDate {
  const shifted = days + DAYS_FROM_0000_03_01_TO_1970_01_01;
  const era = Math.floor(shifted / DAYS_PER_400_YEARS);
  const dayOfEra = shifted - era * DAYS_PER_400_YEARS;
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / DAYS_PER_4_YEARS) +
      Math.floor(dayOfEra / DAYS_PER_100_YEARS) -
      Math.floor(dayOfEra / CENTURY_LEAP_DAY_CORRECTION_DIVISOR)) /
      DAYS_PER_YEAR,
  );
  const dayOfMarchBasedYear =
    dayOfEra -
    (DAYS_PER_YEAR * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const marchBasedMonth = Math.floor(
    (MARCH_BASED_MONTH_LENGTH_DIVISOR * dayOfMarchBasedYear + MARCH_BASED_MONTH_LENGTH_ROUNDING) /
      MARCH_BASED_MONTH_LENGTH_FACTOR,
  );
  const day =
    dayOfMarchBasedYear -
    Math.floor(
      (MARCH_BASED_MONTH_LENGTH_FACTOR * marchBasedMonth + MARCH_BASED_MONTH_LENGTH_ROUNDING) /
        MARCH_BASED_MONTH_LENGTH_DIVISOR,
    ) +
    1;
  const isJanuaryOrFebruary = marchBasedMonth >= FIRST_JANUARY_BASED_MARCH_MONTH;
  const month = isJanuaryOrFebruary
    ? marchBasedMonth - JANUARY_FEBRUARY_MONTH_SHIFT
    : marchBasedMonth + MARCH_MONTH_SHIFT;
  const year = yearOfEra + era * YEARS_PER_400 + (isJanuaryOrFebruary ? 1 : 0);
  return { year, month, day };
}

/** Formats a civil date as `YYYY-MM-DD`. */
function formatIsoDate(civil: CivilDate): string {
  const year = String(civil.year).padStart(ISO_YEAR_PAD_LENGTH, '0');
  const month = String(civil.month).padStart(ISO_DATE_PAD_LENGTH, '0');
  const day = String(civil.day).padStart(ISO_DATE_PAD_LENGTH, '0');
  return `${year}-${month}-${day}`;
}

/** True for a strict `YYYY-MM-DD` string that names a real calendar date from 2000 to 2199. */
export function isIsoDate(value: string): boolean {
  return parseIsoDate(value) !== undefined;
}

/**
 * The seed for a day's puzzle: `"daily:" + isoDate`. PLAN.md §7.2.
 * @throws RangeError if `isoDate` is not a valid ISO date (see `isIsoDate`).
 */
export function dailySeed(isoDate: string): string {
  requireIsoDate('dailySeed', isoDate);
  return `daily:${isoDate}`;
}

/**
 * The weekday of a date: 1 = Monday ... 7 = Sunday.
 * @throws RangeError if `isoDate` is not a valid ISO date.
 */
export function weekdayOf(isoDate: string): DailyParams['weekday'] {
  const days = civilToDays(requireIsoDate('weekdayOf', isoDate));
  const mondayBasedIndex =
    (((days + THURSDAY_INDEX_OF_EPOCH) % DAYS_PER_WEEK) + DAYS_PER_WEEK) % DAYS_PER_WEEK;
  return (mondayBasedIndex + 1) as DailyParams['weekday'];
}

/**
 * Number of days from `a` to `b` (`b - a`, negative when `b` is earlier).
 * @throws RangeError if either argument is not a valid ISO date.
 */
export function daysBetween(a: string, b: string): number {
  const daysOfA = civilToDays(requireIsoDate('daysBetween', a));
  const daysOfB = civilToDays(requireIsoDate('daysBetween', b));
  return daysOfB - daysOfA;
}

/**
 * The ISO date `dayCount` days after `isoDate` (`dayCount` may be negative).
 * @throws RangeError if `isoDate` is invalid, `dayCount` is not a safe integer, or the result leaves 2000–2199.
 */
export function addDays(isoDate: string, dayCount: number): string {
  const days = civilToDays(requireIsoDate('addDays', isoDate));
  if (!Number.isSafeInteger(dayCount)) {
    throw new RangeError('addDays: dayCount must be a safe integer');
  }
  const result = formatIsoDate(daysToCivil(days + dayCount));
  if (!isIsoDate(result)) {
    throw new RangeError(
      `addDays: ${isoDate} + ${dayCount} days is outside ${FIRST_YEAR}–${LAST_YEAR}`,
    );
  }
  return result;
}

/**
 * The daily number of a date: days since `DAILY_EPOCH` plus one, so the epoch is 1.
 * @throws RangeError if `isoDate` is invalid or earlier than `DAILY_EPOCH`.
 */
export function dailyNumber(isoDate: string): number {
  const number = daysBetween(DAILY_EPOCH, isoDate) + 1;
  if (number < 1) {
    throw new RangeError(`dailyNumber: ${isoDate} is before DAILY_EPOCH (${DAILY_EPOCH})`);
  }
  return number;
}

/**
 * Generator parameters for a day, taken from `DAILY_SCHEDULE` for its weekday.
 * `minScore` is left out while the schedule has none.
 * @throws RangeError if `isoDate` is not a valid ISO date.
 */
export function dailyParams(isoDate: string): DailyParams {
  const weekday = weekdayOf(isoDate);
  const slot = DAILY_SCHEDULE[weekday];
  return {
    size: slot.size,
    tier: slot.tier,
    ...(slot.minScore === undefined ? {} : { minScore: slot.minScore }),
    weekday,
  };
}
