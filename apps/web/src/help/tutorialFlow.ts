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

/** How to carry out a step: a one-line summary, then what to do with each kind of input. */
export interface StepInstruction {
  /** What to do, in the theme's words, e.g. "Pop the balloon with the thick ring." */
  summary: string;
  touch: string;
  mouse: string;
  keyboard: string;
}

/** The wording of one kind of move (removing or keeping), before it is joined into the lists. */
interface MoveWording {
  summary: string;
  touch: string;
  mouse: string;
  keyboard: string;
}

function removeWording(count: number, strings: ThemeStrings): MoveWording {
  const target = count === 1 ? withRing(strings.piece) : withRing(strings.pieces);
  return {
    summary: `${capitalize(strings.remove)} the ${target}.`,
    touch: `Tap ${count === 1 ? 'it' : 'each one'}. The tool is already on ${capitalize(strings.remove)}.`,
    mouse: `Click ${count === 1 ? 'it' : 'each one'}.`,
    keyboard: `Arrow to ${count === 1 ? 'it' : 'each one'}, then press Space.`,
  };
}

function keepWording(count: number, strings: ThemeStrings): MoveWording {
  const target = count === 1 ? withRing(strings.piece) : withRing(strings.pieces);
  return {
    summary: `Mark the ${target} as ${strings.kept}.`,
    touch: `Tap ${count === 1 ? 'it' : 'each one'}. The tool is already on ${capitalize(strings.keep)}.`,
    mouse: `Right-click ${count === 1 ? 'it' : 'each one'}.`,
    keyboard: `Arrow to ${count === 1 ? 'it' : 'each one'}, then press K.`,
  };
}

/** What the highlighted piece or pieces of a step look like on the board (the thick ring). */
function withRing(noun: string): string {
  return `${noun} with the thick ring`;
}

/**
 * How to make the step's moves, in the theme's words. A step that both removes and keeps names
 * each action at the start of its line.
 */
export function stepInstruction(step: Step, strings: ThemeStrings): StepInstruction {
  const moves: { label: string; wording: MoveWording }[] = [];
  const removeCount = countOf(step, Mark.REMOVED);
  const keepCount = countOf(step, Mark.KEPT);
  if (removeCount > 0) {
    moves.push({ label: capitalize(strings.remove), wording: removeWording(removeCount, strings) });
  }
  if (keepCount > 0) {
    moves.push({ label: capitalize(strings.keep), wording: keepWording(keepCount, strings) });
  }
  const join = (pick: (wording: MoveWording) => string): string =>
    moves
      .map(({ label, wording }) =>
        moves.length > 1 ? `${label}: ${pick(wording)}` : pick(wording),
      )
      .join(' ');
  return {
    summary: moves.map(({ wording }) => wording.summary).join(' '),
    touch: join((wording) => wording.touch),
    mouse: join((wording) => wording.mouse),
    keyboard: join((wording) => wording.keyboard),
  };
}
