import { weekdayOf } from '@game/engine';

import type { DailyResults } from './dailyResults';

/** How a day of the stats calendar is marked. */
export type CalendarDayStatus =
  'solved-on-day' | 'solved-later' | 'missed' | 'open' | 'unavailable';

/** One day cell of the calendar. */
export interface CalendarDay {
  date: string;
  dayOfMonth: number;
  status: CalendarDayStatus;
  /** True when the daily exists and may be played from the archive (`first` to `today`). */
  isPlayable: boolean;
}

/** A calendar week, Monday first; `null` pads days outside the month. */
export type CalendarWeek = (CalendarDay | null)[];

/** What `buildMonthCalendar` needs. `first` is the first date with a daily file. */
export interface MonthCalendarInput {
  year: number;
  /** 1 to 12. */
  month: number;
  results: Readonly<DailyResults>;
  today: string;
  first: string;
}

const PART_DIGITS = 2;
const DAYS_PER_WEEK = 7;

function formatDate(year: number, month: number, day: number): string {
  const paddedMonth = String(month).padStart(PART_DIGITS, '0');
  const paddedDay = String(day).padStart(PART_DIGITS, '0');
  return `${String(year).padStart(4, '0')}-${paddedMonth}-${paddedDay}`;
}

/** Days in a month; UTC arithmetic keeps it independent of the device's time zone and DST. */
function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function statusOf(date: string, input: MonthCalendarInput): CalendarDayStatus {
  const result = input.results[date];
  if (result?.solved === true) {
    return result.completedOnDay ? 'solved-on-day' : 'solved-later';
  }
  if (date < input.first || date > input.today) {
    return 'unavailable';
  }
  return date === input.today ? 'open' : 'missed';
}

function buildDay(day: number, input: MonthCalendarInput): CalendarDay {
  const date = formatDate(input.year, input.month, day);
  return {
    date,
    dayOfMonth: day,
    status: statusOf(date, input),
    isPlayable: date >= input.first && date <= input.today,
  };
}

/**
 * The weeks of one month for the stats calendar, Monday first. Days solved on the day, solved
 * later and missed are told apart; days outside `first`..`today` are `unavailable`.
 */
export function buildMonthCalendar(input: MonthCalendarInput): CalendarWeek[] {
  const days: CalendarWeek = [];
  const leadingBlanks = weekdayOf(formatDate(input.year, input.month, 1)) - 1;
  for (let blank = 0; blank < leadingBlanks; blank++) {
    days.push(null);
  }
  for (let day = 1; day <= daysInMonth(input.year, input.month); day++) {
    days.push(buildDay(day, input));
  }
  while (days.length % DAYS_PER_WEEK !== 0) {
    days.push(null);
  }
  const weeks: CalendarWeek[] = [];
  for (let start = 0; start < days.length; start += DAYS_PER_WEEK) {
    weeks.push(days.slice(start, start + DAYS_PER_WEEK));
  }
  return weeks;
}
