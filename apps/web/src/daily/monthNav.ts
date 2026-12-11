import { formatMonth } from './formatDaily';

const MONTHS_PER_YEAR = 12;

/** A month as one number, year * 12 + (month - 1), so stepping a month is `± 1`. */
export function monthIndexOf(isoDate: string): number {
  return Number(isoDate.slice(0, 4)) * MONTHS_PER_YEAR + Number(isoDate.slice(5, 7)) - 1;
}

/** The year and month (1 to 12) of a month index. */
export function yearAndMonthOf(index: number): { year: number; month: number } {
  return { year: Math.floor(index / MONTHS_PER_YEAR), month: (index % MONTHS_PER_YEAR) + 1 };
}

/** A month index for people, e.g. "December 2026". */
export function monthName(index: number): string {
  const { year, month } = yearAndMonthOf(index);
  return formatMonth(year, month);
}

/** The accessible names of the two month buttons. */
export interface MonthNavLabels {
  previous: string;
  next: string;
}

/** Names for the month buttons: each says where it leads, or why it can't. */
export function monthNavLabels(shown: number, first: number, latest: number): MonthNavLabels {
  return {
    previous:
      shown > first
        ? `Previous month, ${monthName(shown - 1)}`
        : `Previous month, none before ${monthName(first)}`,
    next: shown < latest ? `Next month, ${monthName(shown + 1)}` : 'Next month, not yet',
  };
}
