import { MAX_PUZZLE_JSON_BYTES, parsePuzzleFile } from '@game/engine';
import type { ParsedPuzzleFile } from '@game/engine';

/** `manifest.json` of the daily folder (PLAN §7.2). */
export interface DailyManifest {
  first: string;
  last: string;
  files: number;
}

/** Why a daily could not be loaded. */
export type DailyLoadErrorCode = 'NOT_FOUND' | 'NETWORK' | 'BAD_FILE' | 'WRONG_DATE';

/** A typed result: the app never generates dailies itself, so every failure means "unavailable". */
export type DailyLoad<T> = { ok: true; value: T } | { ok: false; code: DailyLoadErrorCode };

function fail(code: DailyLoadErrorCode): { ok: false; code: DailyLoadErrorCode } {
  return { ok: false, code };
}

function isDailyManifest(value: unknown): value is DailyManifest {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const manifest = value as Record<string, unknown>;
  return (
    typeof manifest.first === 'string' &&
    typeof manifest.last === 'string' &&
    typeof manifest.files === 'number'
  );
}

/** The daily files' base URL, which follows Vite's `base` setting. */
function dailyUrl(path: string): string {
  return `${import.meta.env.BASE_URL}daily/${path}`;
}

/** The URL of one day's puzzle file, `daily/YYYY/YYYY-MM-DD.json`. */
export function dailyFileUrl(date: string): string {
  return dailyUrl(`${date.slice(0, 4)}/${date}.json`);
}

/** Reads a response body as JSON, refusing anything over the puzzle file size cap. */
async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.length > MAX_PUZZLE_JSON_BYTES) {
    throw new RangeError('daily file is too large');
  }
  return JSON.parse(text) as unknown;
}

/** Fetches `manifest.json`. It always revalidates, because it changes when dailies are added. */
export async function fetchManifest(): Promise<DailyLoad<DailyManifest>> {
  let response: Response;
  try {
    response = await fetch(dailyUrl('manifest.json'), { cache: 'no-cache' });
  } catch {
    return fail('NETWORK');
  }
  if (!response.ok) {
    return fail(response.status === 404 ? 'NOT_FOUND' : 'NETWORK');
  }
  try {
    const json = await readJson(response);
    return isDailyManifest(json) ? { ok: true, value: json } : fail('BAD_FILE');
  } catch {
    return fail('BAD_FILE');
  }
}

/**
 * Fetches and validates one day's puzzle file. The files are immutable, so default caching is
 * right. The file's own `meta.daily.date` must match the requested date.
 */
export async function fetchDaily(date: string): Promise<DailyLoad<ParsedPuzzleFile>> {
  let response: Response;
  try {
    response = await fetch(dailyFileUrl(date));
  } catch {
    return fail('NETWORK');
  }
  if (!response.ok) {
    return fail(response.status === 404 ? 'NOT_FOUND' : 'NETWORK');
  }
  let json: unknown;
  try {
    json = await readJson(response);
  } catch {
    return fail('BAD_FILE');
  }
  const parsed = parsePuzzleFile(json);
  if (!parsed.ok) {
    return fail('BAD_FILE');
  }
  if (parsed.value.file.meta?.daily?.date !== date) {
    return fail('WRONG_DATE');
  }
  return { ok: true, value: parsed.value };
}
