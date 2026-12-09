import { Mark } from '@game/engine';

import type { PieceAction } from '../components/board/pieceAction';
import type { InputMode } from './settingsStore';

/**
 * The mark a piece gets after the player acts on it (PLAN §6.4).
 *
 * | action          | UNKNOWN | REMOVED | KEPT    |
 * |-----------------|---------|---------|---------|
 * | primary (tool)  | REMOVED | UNKNOWN | REMOVED |
 * | secondary       | KEPT    | KEPT    | UNKNOWN |
 * | primary (cycle) | REMOVED | KEPT    | UNKNOWN |
 */
export function nextMark(current: Mark, action: PieceAction, inputMode: InputMode): Mark {
  // OPEN-QUESTION Q3: two-action model (remove / mark) is the default; cycling is a setting (PLAN §11).
  if (action === 'secondary') {
    return current === Mark.KEPT ? Mark.UNKNOWN : Mark.KEPT;
  }
  if (inputMode === 'cycle') {
    return nextInCycle(current);
  }
  return current === Mark.REMOVED ? Mark.UNKNOWN : Mark.REMOVED;
}

function nextInCycle(current: Mark): Mark {
  if (current === Mark.UNKNOWN) {
    return Mark.REMOVED;
  }
  return current === Mark.REMOVED ? Mark.KEPT : Mark.UNKNOWN;
}
