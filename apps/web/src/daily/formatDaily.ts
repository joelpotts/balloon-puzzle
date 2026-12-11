import type { Tier } from '@game/engine';

import type { CalendarDayStatus } from './monthCalendar';

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const monthFormat = new Intl.DateTimeFormat('en-GB', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const weekdayDateFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/** The desktop play heading, e.g. "Thursday 10 Dec". Takes `YYYY-MM-DD`. */
export function formatWeekdayDate(isoDate: string): string {
  return weekdayDateFormat.format(utcMidday(isoDate)).replace(',', '');
}

/** The weekday names of the stats table, Monday first. */
export const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

/** The date's midday in UTC: formatting it in UTC never shifts the calendar day. */
function utcMidday(isoDate: string): Date {
  return new Date(`${isoDate}T12:00:00Z`);
}

/** A daily's date for people, e.g. "Wed 9 Dec". Takes `YYYY-MM-DD`. */
export function formatDailyDate(isoDate: string): string {
  return dateFormat.format(utcMidday(isoDate));
}

/** What `difficultyLabel` needs: a puzzle's size, its tier when known, and a daily's score band. */
export interface DifficultyInfo {
  size: number;
  /** Absent or `unrated` when the difficulty is not known (yet). */
  tier?: Tier | 'unrated' | null;
  /** Set on the harder-half daily days (Tue, Thu, Sat, Sun); the label gets a trailing "+". */
  minScore?: number;
}

function capitalise(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function knownTier({ tier }: DifficultyInfo): Tier | null {
  return tier === undefined || tier === null || tier === 'unrated' ? null : tier;
}

/** A tier's name for people, e.g. "Medium". */
export function tierLabel(tier: Tier): string {
  return capitalise(tier);
}

/** The size and difficulty chip text, e.g. "8×8 · Medium+" ("+" marks the harder half) or "8×8". */
export function difficultyLabel(info: DifficultyInfo): string {
  const sizeText = `${info.size}×${info.size}`;
  const tier = knownTier(info);
  if (tier === null) {
    return sizeText;
  }
  return `${sizeText} · ${tierLabel(tier)}${info.minScore === undefined ? '' : '+'}`;
}

/** The chip's spoken label, e.g. "8 by 8, medium, harder half". */
export function difficultyDescription(info: DifficultyInfo): string {
  const parts = [`${info.size} by ${info.size}`];
  const tier = knownTier(info);
  if (tier !== null) {
    parts.push(tier);
    if (info.minScore !== undefined) {
      parts.push('harder half');
    }
  }
  return parts.join(', ');
}

const dayLabelFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

const STATUS_WORDS: Record<CalendarDayStatus, string> = {
  'solved-on-day': 'solved on the day',
  'solved-later': 'solved later',
  missed: 'missed',
  open: 'open',
  unavailable: 'no puzzle',
};

const longDateFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** A date written out in full, e.g. "Monday 7 December 2026". Takes `YYYY-MM-DD`. */
export function formatLongDate(isoDate: string): string {
  return longDateFormat.format(utcMidday(isoDate)).replace(',', '');
}

/** A calendar day's full spoken label, e.g. "Thursday 10 December: open, today". */
export function calendarDayLabel(
  isoDate: string,
  status: CalendarDayStatus,
  isToday: boolean,
): string {
  const date = dayLabelFormat.format(utcMidday(isoDate)).replace(',', '');
  return `${date}: ${STATUS_WORDS[status]}${isToday ? ', today' : ''}`;
}

/** A month for people, e.g. "December 2026". */
export function formatMonth(year: number, month: number): string {
  return monthFormat.format(new Date(Date.UTC(year, month - 1, 1, 12)));
}
