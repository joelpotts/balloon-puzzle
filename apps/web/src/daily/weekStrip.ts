import { addDays, weekdayOf } from '@game/engine';

import { isSolvedOnDay } from './dailyResults';
import type { DailyResults } from './dailyResults';
import { WEEKDAY_NAMES } from './formatDaily';

/** How a day of the week strip is marked. */
export type WeekDayStatus = 'solved-on-day' | 'solved-later' | 'missed' | 'future';

/** One day of the win sheet's this-week strip. */
export interface WeekStripDay {
  date: string;
  /** The weekday's first letter, shown in the strip. */
  letter: string;
  status: WeekDayStatus;
  isToday: boolean;
  /** The full spoken label, e.g. "Thursday, today: solved". */
  label: string;
}

const STATUS_WORDS: Record<WeekDayStatus, string> = {
  'solved-on-day': 'solved on the day',
  'solved-later': 'solved later, not on the day',
  missed: 'missed',
  future: 'not yet',
};

function statusOf(day: string, date: string, results: Readonly<DailyResults>): WeekDayStatus {
  if (day > date) {
    return 'future';
  }
  const result = results[day];
  if (isSolvedOnDay(result)) {
    return 'solved-on-day';
  }
  return result?.solved === true ? 'solved-later' : 'missed';
}

function labelOf(name: string, status: WeekDayStatus, isToday: boolean): string {
  if (!isToday) {
    return `${name}: ${STATUS_WORDS[status]}`;
  }
  // "On the day" says nothing new about today.
  return `${name}, today: ${status === 'solved-on-day' ? 'solved' : STATUS_WORDS[status]}`;
}

/**
 * The Mon..Sun week containing `date`, for the win sheet. It follows the rule of the share text's
 * `weekGlyphs`: a day is solved only when solved on the day itself, and days after `date` are
 * always unsolved ("not yet"). `today` only decides which day is marked as today; it is `date`
 * unless the player is solving an archive daily.
 */
export function weekStrip(
  date: string,
  results: Readonly<DailyResults>,
  today: string = date,
): WeekStripDay[] {
  const monday = addDays(date, 1 - weekdayOf(date));
  return WEEKDAY_NAMES.map((name, offset) => {
    const day = addDays(monday, offset);
    const status = statusOf(day, date, results);
    const isToday = day === today;
    return {
      date: day,
      letter: name.charAt(0),
      status,
      isToday,
      label: labelOf(name, status, isToday),
    };
  });
}
