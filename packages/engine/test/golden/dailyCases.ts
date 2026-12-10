import { addDays } from '../../src/index.js';

/** First of the pinned days: a Monday, so the 14 days cover every weekday twice. */
export const DAILY_GOLDEN_FIRST_DATE = '2027-01-04';
export const DAILY_GOLDEN_DAY_COUNT = 14;

/** One entry of `daily.json`: a date and the puzzle its daily must keep producing. */
export interface DailyGoldenEntry {
  date: string;
  /** Share code of the generated puzzle. */
  code: string;
  score: number;
  generatorVersion: number;
}

/** The pinned dates, in order. */
export function dailyGoldenDates(): string[] {
  return Array.from({ length: DAILY_GOLDEN_DAY_COUNT }, (_, offset) =>
    addDays(DAILY_GOLDEN_FIRST_DATE, offset),
  );
}
