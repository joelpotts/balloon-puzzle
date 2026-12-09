import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * `manifest.json` of a daily directory (PLAN.md §7.2). `generatorVersions` maps a generator
 * version to the first and last date it generated.
 */
export interface DailyManifest {
  first: string;
  last: string;
  files: number;
  generatorVersions: Record<string, [first: string, last: string]>;
}

/** Name of the manifest file inside the daily directory. */
export const MANIFEST_FILE_NAME = 'manifest.json';

const YEAR_DIRECTORY = /^\d{4}$/u;
const DAILY_FILE_NAME = /^(\d{4}-\d{2}-\d{2})\.json$/u;
const JSON_INDENT = 2;

/** Path of the daily file for `date` inside `dailyDir`: `<dir>/YYYY/YYYY-MM-DD.json`. */
export function dailyFilePath(dailyDir: string, date: string): string {
  return join(dailyDir, date.slice(0, 4), `${date}.json`);
}

/** Dates that have a daily file in `dailyDir`, sorted oldest first. A missing directory has none. */
export async function listDailyDates(dailyDir: string): Promise<string[]> {
  const dates: string[] = [];
  for (const year of await readNames(dailyDir)) {
    if (!YEAR_DIRECTORY.test(year)) {
      continue;
    }
    for (const name of await readNames(join(dailyDir, year))) {
      const date = DAILY_FILE_NAME.exec(name)?.[1];
      if (date !== undefined) {
        dates.push(date);
      }
    }
  }
  return dates.sort();
}

/**
 * Builds the manifest by scanning every daily file in `dailyDir`, not from one run alone.
 * Returns `undefined` when there are no files. A file whose `meta.generatorVersion` cannot
 * be read counts under the version "unknown".
 */
export async function scanManifest(dailyDir: string): Promise<DailyManifest | undefined> {
  const dates = await listDailyDates(dailyDir);
  const first = dates[0];
  const last = dates.at(-1);
  if (first === undefined || last === undefined) {
    return undefined;
  }
  const generatorVersions: DailyManifest['generatorVersions'] = {};
  for (const date of dates) {
    const version = await readGeneratorVersion(dailyFilePath(dailyDir, date));
    const range = generatorVersions[version];
    generatorVersions[version] = range ? [range[0], date] : [date, date];
  }
  return { first, last, files: dates.length, generatorVersions };
}

/** Text of a manifest file: pretty JSON with a trailing newline. */
export function manifestText(manifest: DailyManifest): string {
  return `${JSON.stringify(manifest, null, JSON_INDENT)}\n`;
}

async function readNames(directory: string): Promise<string[]> {
  try {
    return await readdir(directory);
  } catch {
    return [];
  }
}

async function readGeneratorVersion(path: string): Promise<string> {
  try {
    const json = JSON.parse(await readFile(path, 'utf8')) as {
      meta?: { generatorVersion?: unknown };
    };
    const version = json.meta?.generatorVersion;
    return typeof version === 'number' ? String(version) : 'unknown';
  } catch {
    return 'unknown';
  }
}
