import { DAILY_EPOCH, isIsoDate } from '@game/engine';

/** Where a daily URL (`#/` or `#/daily/:date`) leads. */
export type DailyRouteTarget =
  | { kind: 'play'; date: string }
  | { kind: 'redirect' }
  /** `#/` while the player's clock is still before the first daily. */
  | { kind: 'notStarted' };

/**
 * Resolves the date a daily URL opens. `#/` is today. `#/daily/:date` is the archive and is
 * allowed from `DAILY_EPOCH` up to today (OPEN-QUESTION Q7: the archive is open); malformed,
 * future and too-early dates redirect to `#/` (PLAN §7.3).
 * @param dateParam the `:date` route parameter, or `undefined` for `#/`.
 */
export function resolveDailyRoute(dateParam: unknown, today: string): DailyRouteTarget {
  if (dateParam === undefined) {
    return today >= DAILY_EPOCH ? { kind: 'play', date: today } : { kind: 'notStarted' };
  }
  const isAllowed =
    typeof dateParam === 'string' &&
    isIsoDate(dateParam) &&
    dateParam >= DAILY_EPOCH &&
    dateParam <= today;
  return isAllowed ? { kind: 'play', date: dateParam } : { kind: 'redirect' };
}
