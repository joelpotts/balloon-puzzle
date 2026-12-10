// Also runs in Chromium, WebKit and Firefox (`pnpm --filter @game/engine test:browser`), so it
// must not use Node APIs.
import { describe, expect, it } from 'vitest';

import {
  GENERATOR_VERSION,
  dailyParams,
  dailySeed,
  encodeCode,
  generate,
} from '../../src/index.js';
import goldenJson from './daily.json' with { type: 'json' };
import { DAILY_GOLDEN_DAY_COUNT, DAILY_GOLDEN_FIRST_DATE, dailyGoldenDates } from './dailyCases.js';
import type { DailyGoldenEntry } from './dailyCases.js';

const goldens = goldenJson as DailyGoldenEntry[];

const CHANGED_MESSAGE =
  'A daily changed. Every player would see a different puzzle on that date. If intentional, follow ' +
  'the generator-version-bump skill (PLAN §7.5): bump GENERATOR_VERSION, run golden:update, ' +
  'and announce it in CHANGELOG.md.';
const TEST_TIMEOUT_MS = 60_000;

describe('daily goldens', () => {
  it('pins two full weeks, starting on a Monday', () => {
    expect(goldens.map((entry) => entry.date)).toEqual(dailyGoldenDates());
    expect(goldens).toHaveLength(DAILY_GOLDEN_DAY_COUNT);
    expect(dailyParams(DAILY_GOLDEN_FIRST_DATE).weekday).toBe(1);
  });

  it('was written by the current GENERATOR_VERSION', () => {
    expect(goldens.map((entry) => entry.generatorVersion)).toEqual(
      goldens.map(() => GENERATOR_VERSION),
    );
  });

  it.each(goldens.map((entry) => [entry.date, entry] as const))(
    'reproduces the daily of %s',
    (date, entry) => {
      const result = generate(dailySeed(date), dailyParams(date));

      expect(result.ok).toBe(true);
      if (!result.ok) {
        return;
      }
      const actual = { code: encodeCode(result.value.puzzle), score: result.value.grade.score };

      expect(actual, CHANGED_MESSAGE).toEqual({ code: entry.code, score: entry.score });
    },
    TEST_TIMEOUT_MS,
  );
});
