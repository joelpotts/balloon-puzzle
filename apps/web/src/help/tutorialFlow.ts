import { Mark, nextStep, solveLogically } from '@game/engine';
import type { Board, Marks, Solution, Step, TechniqueId } from '@game/engine';

import { capitalize } from '../components/board/boardLabels';
import type { ThemeStrings } from '../themes/types';

/** The only techniques the tutorial teaches: T1 and T2 (PLAN §4). */
export const TUTORIAL_TECHNIQUES: TechniqueId[] = ['line-empty-full', 'line-saturation'];

/** The step the tutorial shows next, or `null` when nothing is left to decide. */
export function nextTutorialStep(board: Board, marks: Marks): Step | null {
  return nextStep(board, marks, { enabled: TUTORIAL_TECHNIQUES });
}

/**
 * The part of `step` the marks have not carried out yet, or `null` when all of it is done. The
 * tutorial keeps showing this until the step is finished, because `nextTutorialStep` may jump
 * to a different line as soon as one piece is decided.
 */
export function remainingOfStep(step: Step, marks: Marks): Step | null {
  const decisions = step.decisions.filter(({ piece }) => marks[piece] === Mark.UNKNOWN);
  return decisions.length === 0 ? null : { ...step, decisions };
}

/** The steps a player who follows every prompt goes through, from an empty board. */
export function tutorialPlan(board: Board): Step[] {
  return solveLogically(board, { enabled: TUTORIAL_TECHNIQUES }).steps;
}

/** How many steps of the plan the marks already carry out in full. */
export function completedStepCount(plan: readonly Step[], marks: Marks): number {
  return plan.filter((step) => step.decisions.every(({ piece, value }) => marks[piece] === value))
    .length;
}

/**
 * Whether a mark the player just set contradicts the solution. Clearing a piece is never wrong,
 * and neither is a mark the solution agrees with.
 */
export function isWrongMark(solution: Solution, pieceId: number, mark: Mark): boolean {
  if (mark === Mark.UNKNOWN) {
    return false;
  }
  return mark !== (solution[pieceId] === true ? Mark.KEPT : Mark.REMOVED);
}

/** Whether a tap should mean "keep" for this step: keeping needs the other action than removing. */
export function stepNeedsKeep(step: Step | null): boolean {
  return step?.decisions[0]?.value === Mark.KEPT;
}

function countOf(step: Step, value: Mark): number {
  return step.decisions.filter((decision) => decision.value === value).length;
}

/** How to make the step's moves with each input, in the theme's words. */
export function stepInstruction(step: Step, strings: ThemeStrings): string {
  const parts: string[] = [];
  const removeCount = countOf(step, Mark.REMOVED);
  const keepCount = countOf(step, Mark.KEPT);
  if (removeCount > 0) {
    parts.push(
      `${capitalize(strings.remove)} the highlighted ${removeCount === 1 ? strings.piece : strings.pieces}: ` +
        'click or tap, or move to one with the arrow keys and press Space.',
    );
  }
  if (keepCount > 0) {
    parts.push(
      `Mark the highlighted ${keepCount === 1 ? strings.piece : strings.pieces} as ${strings.kept}: ` +
        'tap, right-click, or move to one with the arrow keys and press K.',
    );
  }
  return parts.join(' ');
}
