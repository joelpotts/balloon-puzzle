/// <reference types="node" />
// The engine test tsconfig has no Node types; this file needs them to read the committed daily
// files and the NIGHTLY flag.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  GENERATOR_VERSION,
  dailyParams,
  dailySeed,
  encodeCode,
  generate,
} from '../../src/index.js';

const DAILY_DIR = fileURLToPath(new URL('../../../../apps/web/public/daily', import.meta.url));
const MAX_SAMPLED_FILES = 60;
const TEST_TIMEOUT_MS = process.env.NIGHTLY ? 3_600_000 : 120_000;
const DAILY_FILE_NAME = /^(\d{4}-\d{2}-\d{2})\.json$/;

interface DailyFile {
  date: string;
  code: string;
  solution: string;
}

/** Keeps at most `limit` items, evenly spread (every k-th), always the same ones for the same input. */
function sampleEvery<T>(items: readonly T[], limit: number): T[] {
  if (items.length <= limit) {
    return [...items];
  }
  const step = items.length / limit;
  return Array.from({ length: limit }, (_, index) => items[Math.floor(index * step)] as T);
}

/** Daily files written by the current generator version, oldest first. Files of older versions are skipped. */
function readCurrentVersionDailies(): DailyFile[] {
  if (!existsSync(DAILY_DIR)) {
    return [];
  }
  const files: DailyFile[] = [];
  for (const year of readdirSync(DAILY_DIR).sort()) {
    const yearDir = `${DAILY_DIR}/${year}`;
    if (!/^\d{4}$/.test(year) || !existsSync(yearDir)) {
      continue;
    }
    for (const name of readdirSync(yearDir).sort()) {
      const date = DAILY_FILE_NAME.exec(name)?.[1];
      if (date === undefined) {
        continue;
      }
      const json: unknown = JSON.parse(readFileSync(`${yearDir}/${name}`, 'utf8'));
      const { meta, solution } = json as {
        meta: { id: string; generatorVersion: number };
        solution: string;
      };
      if (meta.generatorVersion === GENERATOR_VERSION) {
        files.push({ date, code: meta.id, solution });
      }
    }
  }
  return files;
}

describe('sampleEvery', () => {
  it('keeps everything up to the limit', () => {
    expect(sampleEvery([1, 2, 3], 3)).toEqual([1, 2, 3]);
  });

  it('spreads the sample over the whole list, starting at the first item', () => {
    const items = Array.from({ length: 10 }, (_, index) => index);

    expect(sampleEvery(items, 5)).toEqual([0, 2, 4, 6, 8]);
  });
});

describe('daily goldens', () => {
  const dailies = readCurrentVersionDailies();
  const checked = process.env.NIGHTLY ? dailies : sampleEvery(dailies, MAX_SAMPLED_FILES);

  // BP-22 creates the files; until then there is nothing to compare.
  it.skipIf(checked.length === 0)(
    'regenerates every committed daily of the current version',
    () => {
      for (const daily of checked) {
        const result = generate(dailySeed(daily.date), dailyParams(daily.date));

        expect(result.ok, daily.date).toBe(true);
        if (!result.ok) {
          return;
        }
        expect(encodeCode(result.value.puzzle), `code of ${daily.date}`).toBe(daily.code);
        expect(
          result.value.solution.map((kept) => (kept ? '1' : '0')).join(''),
          `solution of ${daily.date}`,
        ).toBe(daily.solution);
      }
    },
    TEST_TIMEOUT_MS,
  );
});
