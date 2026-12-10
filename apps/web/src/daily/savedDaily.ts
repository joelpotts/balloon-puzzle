import { buildBoard, decodeCode } from '@game/engine';
import type { Board } from '@game/engine';

import { gameKey, load } from '../persistence/storage';

function hasCode(value: unknown): value is { code: string } {
  return (
    typeof value === 'object' && value !== null && 'code' in value && typeof value.code === 'string'
  );
}

/**
 * The puzzle of a daily the player already started, read from its save (PLAN §6.7), or `null`
 * when there is no save, it has no share code (older saves) or the code is not valid. The caller
 * then generates the daily.
 */
export function findSavedDailyBoard(date: string): Board | null {
  const stored = load(gameKey(`daily-${date}`), null, hasCode);
  if (stored === null) {
    return null;
  }
  const decoded = decodeCode(stored.code);
  return decoded.ok ? buildBoard(decoded.value) : null;
}
