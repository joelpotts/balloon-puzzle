import { addDays } from '@game/engine';
import type { DailyParams } from '@game/engine';

import type { DailyResult, DailyResults } from '../daily/dailyResults';
import type { Theme } from '../themes/types';

/** The part of a theme the share text uses (PLAN §6.10). */
export type ShareTheme = Pick<Theme, 'strings' | 'shareGlyphs'>;

/** Everything the daily result text is built from. */
export interface DailyShareInput {
  /** The puzzle's date, `YYYY-MM-DD`. */
  date: string;
  /** The result of that day's daily; it must be solved. */
  result: DailyResult;
  /** The day's generator parameters, which give the tier and size. */
  params: DailyParams;
  /** Results keyed by local date. Only the Mon..Sun week containing `date` is read. */
  results: Readonly<DailyResults>;
  theme: ShareTheme;
  /** Where the daily page lives, e.g. `https://example.org/#/daily`. */
  dailyUrl: string;
}

const DAYS_IN_WEEK = 7;
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const MS_PER_SECOND = 1000;
const PAD_DIGITS = 2;

const shareDateFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** A date for the share header, e.g. "Thu 10 Dec 2026" (en-GB with the commas removed). */
export function formatShareDate(isoDate: string): string {
  const midday = new Date(`${isoDate}T12:00:00Z`);
  return shareDateFormat.format(midday).replace(/,/g, '');
}

/** A solve time for the share text: `m:ss`, or `h:mm:ss` from one hour up. */
export function formatShareTime(timeMs: number): string {
  const totalSeconds = Math.floor(timeMs / MS_PER_SECOND);
  const seconds = String(totalSeconds % SECONDS_PER_MINUTE).padStart(PAD_DIGITS, '0');
  if (totalSeconds < SECONDS_PER_HOUR) {
    const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
    return `${minutes}:${seconds}`;
  }
  const hours = Math.floor(totalSeconds / SECONDS_PER_HOUR);
  const minutes = String(
    Math.floor((totalSeconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE),
  ).padStart(PAD_DIGITS, '0');
  return `${hours}:${minutes}:${seconds}`;
}

/** Whether a day's result is a solve on that day itself: the only kind that shows as solved. */
function isSolvedOnDay(result: DailyResult | undefined): boolean {
  return result !== undefined && result.solved && result.completedOnDay;
}

/**
 * Seven glyphs for the Mon..Sun week containing `date`. A day is solved only when its daily was
 * solved on that day; days after `date` are always unsolved.
 */
export function weekGlyphs(
  date: string,
  weekday: DailyParams['weekday'],
  results: Readonly<DailyResults>,
  glyphs: ShareTheme['shareGlyphs'],
): string {
  const monday = addDays(date, 1 - weekday);
  let row = '';
  for (let offset = 0; offset < DAYS_IN_WEEK; offset += 1) {
    const day = addDays(monday, offset);
    const solved = day <= date && isSolvedOnDay(results[day]);
    row += solved ? glyphs.solved : glyphs.unsolved;
  }
  return row;
}

/**
 * The spoiler-free text shared after a daily is solved (PLAN §6.10). It holds the date, the
 * tier and size, the time, the hints used and the week, and never the board.
 */
export function buildDailyShare(input: DailyShareInput): string {
  const { date, result, params, results, theme, dailyUrl } = input;
  const { strings, shareGlyphs } = theme;
  const tierName = params.tier.charAt(0).toUpperCase() + params.tier.slice(1);
  const header = `${strings.appTitle} #${result.number} · ${formatShareDate(date)}`;
  const summary = `${tierName} ${params.size}×${params.size} ${shareGlyphs.solved} ${formatShareTime(result.timeMs)}  ${shareGlyphs.hint}${result.hintsUsed}`;
  const week = `Week: ${weekGlyphs(date, params.weekday, results, shareGlyphs)}`;
  return [header, summary, week, dailyUrl].join('\n');
}
