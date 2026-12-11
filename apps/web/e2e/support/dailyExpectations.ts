import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { dailyNumber, dailyParams, dailySeed, encodeCode, generate } from '@game/engine';
import type { Page } from '@playwright/test';

const GOLDEN_FILE = resolve(
  import.meta.dirname,
  '../../../../packages/engine/test/golden/daily.json',
);
const SAVE_KEY_PREFIX = 'bp:v1:game:daily-';

/**
 * The play page's `h1` on a daily route: the date ("Thu 10 Dec", or "Thursday 10 Dec" on desktop) once the board is there, or
 * "Daily puzzle" while it is still being made. Matching both keeps the check free of timing.
 */
export const DAILY_HEADING = /^(Daily puzzle|[A-Z][a-z]{2,8} \d{1,2} [A-Z][a-z]{2})$/;

/** What the app must show for one daily, worked out by the engine in Node (not by the app). */
export interface ExpectedDaily {
  code: string;
  number: number;
  /** The pieces the solution removes. */
  removedPieces: number[];
}

/** The daily of a date as the engine makes it, for solving it and checking what the app shows. */
export function expectedDaily(date: string): ExpectedDaily {
  const result = generate(dailySeed(date), dailyParams(date));
  if (!result.ok) {
    throw new Error(`The daily of ${date} did not generate: ${result.error.message}`);
  }
  const { puzzle, solution } = result.value;
  return {
    code: encodeCode(puzzle),
    number: dailyNumber(date),
    removedPieces: solution.flatMap((isKept, index) => (isKept ? [] : [index])),
  };
}

/** The share code pinned for a date in the engine's daily goldens (`daily.json`). */
export function goldenCode(date: string): string {
  const entries = JSON.parse(readFileSync(GOLDEN_FILE, 'utf8')) as { date: string; code: string }[];
  const entry = entries.find((candidate) => candidate.date === date);
  if (entry === undefined) {
    throw new Error(`No daily golden for ${date}`);
  }
  return entry.code;
}

/** The share code stored in a daily's save, once the app has written one (a move was made). */
export async function savedDailyCode(page: Page, date: string): Promise<string | undefined> {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    return raw === null ? undefined : (JSON.parse(raw) as { code?: string }).code;
  }, `${SAVE_KEY_PREFIX}${date}`);
}
