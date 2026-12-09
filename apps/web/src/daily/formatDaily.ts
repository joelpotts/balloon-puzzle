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

/** A month for people, e.g. "December 2026". */
export function formatMonth(year: number, month: number): string {
  return monthFormat.format(new Date(Date.UTC(year, month - 1, 1, 12)));
}
