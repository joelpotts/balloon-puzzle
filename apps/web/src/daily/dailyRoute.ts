import { DAILY_EPOCH, isIsoDate } from '@game/engine';

/** Where a `#/daily` or `#/daily/:date` URL leads. */
export type DailyRouteTarget = { kind: 'play'; date: string } | { kind: 'redirect' };

/**
 * Resolves the date a daily URL opens. `#/daily` is today. `#/daily/:date` is the archive and is
 * allowed from the first available daily up to today (OPEN-QUESTION Q7: the archive is open);
 * malformed, future and too-early dates redirect to `#/daily`.
 * @param dateParam the `:date` route parameter, or `undefined` for `#/daily`.
 * @param firstDate the manifest's first date; `null` while the manifest is unknown, when the
 *   launch date is the lower bound.
 */
export function resolveDailyRoute(
  dateParam: unknown,
  today: string,
  firstDate: string | null,
): DailyRouteTarget {
  if (dateParam === undefined) {
    return { kind: 'play', date: today };
  }
  const earliest = firstDate !== null && firstDate > DAILY_EPOCH ? firstDate : DAILY_EPOCH;
  const isAllowed =
    typeof dateParam === 'string' &&
    isIsoDate(dateParam) &&
    dateParam >= earliest &&
    dateParam <= today;
  return isAllowed ? { kind: 'play', date: dateParam } : { kind: 'redirect' };
}
