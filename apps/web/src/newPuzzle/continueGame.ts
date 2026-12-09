import { decodeCode } from '@game/engine';

import { gameKey, load, loadGamesIndex } from '../persistence/storage';

/** The free-play game the Continue card offers. */
export interface ContinueGame {
  code: string;
  size: number;
  elapsedMs: number;
}

const DAILY_KEY_PREFIX = 'daily-';

function hasElapsedMs(value: unknown): value is { elapsedMs: number } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'elapsedMs' in value &&
    typeof value.elapsedMs === 'number' &&
    Number.isFinite(value.elapsedMs)
  );
}

/**
 * The most recently saved unfinished free-play game (PLAN §6.7), or `null`.
 * Daily puzzles have their own card; saves whose code no longer decodes are skipped.
 */
export function findContinueGame(): ContinueGame | null {
  const unfinished = loadGamesIndex()
    .filter((entry) => !entry.completed && !entry.key.startsWith(DAILY_KEY_PREFIX))
    .sort((a, b) => b.savedAt - a.savedAt);
  for (const entry of unfinished) {
    const decoded = decodeCode(entry.key);
    const stored = load(gameKey(entry.key), null, hasElapsedMs);
    if (decoded.ok && stored !== null) {
      return { code: entry.key, size: decoded.value.size, elapsedMs: stored.elapsedMs };
    }
  }
  return null;
}

/** Elapsed play time as `m:ss`, or `h:mm:ss` from one hour. */
export function formatElapsed(elapsedMs: number): string {
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes < 60) {
    return `${totalMinutes}:${seconds}`;
  }
  const minutes = String(totalMinutes % 60).padStart(2, '0');
  return `${Math.floor(totalMinutes / 60)}:${minutes}:${seconds}`;
}
