import { nextStep } from '@game/engine';
import type { Board, Marks, Step, TechniqueId } from '@game/engine';

/**
 * The techniques a hint may use (PLAN §3.9): every default one plus `contradiction`. The
 * experimental `band-sum` stays off, as it does for the grader.
 */
export const HINT_TECHNIQUES: TechniqueId[] = [
  'line-empty-full',
  'line-saturation',
  'line-fit',
  'pair-subset',
  'pair-overlap',
  'triple-window',
  'contradiction',
];

/**
 * The next logical step from the player's marks, or `null` when none is found (the puzzle is
 * solved or stuck). The player's `REMOVED` and `KEPT` marks count as facts, so call this only
 * when `findMistakes` found nothing.
 */
export function nextHintStep(board: Board, marks: Marks): Step | null {
  return nextStep(board, marks, { enabled: HINT_TECHNIQUES });
}
