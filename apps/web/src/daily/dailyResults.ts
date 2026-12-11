import { addDays, daysBetween, isIsoDate, weekdayOf } from '@game/engine';

/** The outcome of one daily puzzle (PLAN §6.7). */
export interface DailyResult {
  solved: boolean;
  timeMs: number;
  hintsUsed: number;
  checksUsed: number;
  /** True when it was solved on the day itself (counts for the streak). */
  completedOnDay: boolean;
  number: number;
}

/** Results keyed by local date, `YYYY-MM-DD`. */
export type DailyResults = Record<string, DailyResult>;

const WEEKDAY_COUNT = 7;

function isCount(field: unknown): field is number {
  return typeof field === 'number' && Number.isFinite(field) && field >= 0;
}

function isDailyResult(value: unknown): value is DailyResult {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const result = value as Record<string, unknown>;
  return (
    typeof result.solved === 'boolean' &&
    isCount(result.timeMs) &&
    isCount(result.hintsUsed) &&
    isCount(result.checksUsed) &&
    typeof result.completedOnDay === 'boolean' &&
    isCount(result.number)
  );
}

/** Whether a stored value is a map of real calendar dates to valid results. */
export function isDailyResults(value: unknown): value is DailyResults {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.entries(value).every(([date, result]) => isIsoDate(date) && isDailyResult(result))
  );
}

/**
 * Whether a day's result is a solve on that day itself: the only kind that extends a streak and
 * shows as solved in the share text and the week strip (archive solves never do).
 */
export function isSolvedOnDay(result: DailyResult | undefined): boolean {
  return result !== undefined && result.solved && result.completedOnDay;
}

/**
 * The current streak: consecutive days up to `today` solved on the day (PLAN §7.3). When today
 * is not solved yet the count starts from yesterday, so an open today does not break it.
 */
export function currentStreak(results: Readonly<DailyResults>, today: string): number {
  let date = isSolvedOnDay(results[today]) ? today : addDays(today, -1);
  let streak = 0;
  while (isSolvedOnDay(results[date])) {
    streak += 1;
    date = addDays(date, -1);
  }
  return streak;
}

/** The longest run of consecutive days solved on the day, ever. */
export function maxStreak(results: Readonly<DailyResults>): number {
  const dates = Object.keys(results)
    .filter((date) => isSolvedOnDay(results[date]))
    .sort();
  let longest = 0;
  let run = 0;
  let previous: string | null = null;
  for (const date of dates) {
    run = previous !== null && daysBetween(previous, date) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = date;
  }
  return longest;
}

/** How many dailies have been solved, on the day or later. */
export function solvedCount(results: Readonly<DailyResults>): number {
  return Object.values(results).filter((result) => result.solved).length;
}

/** Average solve time per weekday, index 0 = Monday ... 6 = Sunday; `null` when none was solved. */
export function averageTimeByWeekday(results: Readonly<DailyResults>): (number | null)[] {
  const totals = Array.from({ length: WEEKDAY_COUNT }, () => ({ timeMs: 0, count: 0 }));
  for (const [date, result] of Object.entries(results)) {
    const total = totals[weekdayOf(date) - 1];
    if (result.solved && total !== undefined) {
      total.timeMs += result.timeMs;
      total.count += 1;
    }
  }
  return totals.map(({ timeMs, count }) => (count === 0 ? null : Math.round(timeMs / count)));
}
