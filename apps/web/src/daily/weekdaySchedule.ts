import { dailyParams } from '@game/engine';

import { difficultyLabel } from './formatDaily';

/** A week starting on a Monday; only its weekdays matter, the schedule repeats every week. */
const SCHEDULE_WEEK = [
  '2027-01-04',
  '2027-01-05',
  '2027-01-06',
  '2027-01-07',
  '2027-01-08',
  '2027-01-09',
  '2027-01-10',
] as const;

/** Each weekday's size and difficulty, Monday first, e.g. "7×7 · Easy+". */
export function weekdaySchedule(): string[] {
  return SCHEDULE_WEEK.map((date) => difficultyLabel(dailyParams(date)));
}
