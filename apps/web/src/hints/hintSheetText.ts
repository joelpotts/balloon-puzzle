import { Mark } from '@game/engine';
import type { Board, Step } from '@game/engine';

import { capitalize, range } from '../components/board/boardLabels';
import type { ThemeStrings } from '../themes/types';
import { explain } from './explain';
import type { Decision } from './phrases';

/** What the open hint is about. */
export interface HintView {
  /** `mistake`: a wrong mark blocks the hint; `step`: a logical step; `stuck`: no step found. */
  kind: 'mistake' | 'step' | 'stuck';
  /** Set for `step`: "Do it for me" decides these pieces. */
  step: Step | null;
  /** Set for a `mistake` once "Show me" has flagged this piece. */
  shownPieceId: number | null;
}

/** What the main button of the sheet does; the sheet's other button always just closes it. */
export type HintActionKind = 'apply' | 'reveal' | 'check';

/** The words of one hint outcome (PLAN §3.9, BP-47). */
export interface HintSheetText {
  title: string;
  body: string;
  /** The main button, or `null` when the outcome has only "Got it". */
  action: { kind: HintActionKind; label: string } | null;
}

/** The second button, shared by all four outcomes. */
export const HINT_DISMISS_LABEL = 'Got it';

/** Accessible name of the sheet's close button. */
export const HINT_CLOSE_LABEL = 'Close hint';

/** How long the "No mistakes so far" toast stays. */
export const NO_MISTAKES_TOAST_MS = 2200;

/** How long the "{n} mistake(s) found" toast stays. */
export const MISTAKES_FOUND_TOAST_MS = 2600;

/** "1 mistake" or "2 mistakes". */
export function mistakesOf(count: number): string {
  return `${count} ${count === 1 ? 'mistake' : 'mistakes'}`;
}

/** The toast after a check: "No mistakes so far" or "2 mistakes found". */
export function checkToastText(mistakeCount: number): string {
  return mistakeCount === 0 ? 'No mistakes so far' : `${mistakesOf(mistakeCount)} found`;
}

/** How long the toast for a check with `mistakeCount` mistakes stays. */
export function checkToastMs(mistakeCount: number): number {
  return mistakeCount === 0 ? NO_MISTAKES_TOAST_MS : MISTAKES_FOUND_TOAST_MS;
}

/**
 * The label of the button that makes a step's moves: "Pop it for me" when every decision removes,
 * "Keep it for me" when every one keeps, "Do it for me" when mixed.
 */
export function applyLabel(decisions: readonly Decision[], strings: ThemeStrings): string {
  const hasRemove = decisions.some((decision) => decision.value === Mark.REMOVED);
  const hasKeep = decisions.some((decision) => decision.value === Mark.KEPT);
  if (hasRemove && !hasKeep) {
    return `${capitalize(strings.remove)} it for me`;
  }
  if (hasKeep && !hasRemove) {
    return `${capitalize(strings.keep)} it for me`;
  }
  return 'Do it for me';
}

function shownMistakeBody(pieceId: number, board: Board, strings: ThemeStrings): string {
  const piece = board.puzzle.pieces[pieceId];
  if (piece === undefined) {
    return 'One of your marks is wrong. Change it, or undo back to before it.';
  }
  const spot = `${range('row', piece.row, piece.height)}, ${range('column', piece.col, piece.width)}`;
  return `Your mark on the ${strings.piece} at ${spot} is wrong. Change it, or undo back to before it.`;
}

function mistakeText(hint: HintView, board: Board, strings: ThemeStrings): HintSheetText {
  if (hint.shownPieceId !== null) {
    return {
      title: 'Here it is',
      body: shownMistakeBody(hint.shownPieceId, board, strings),
      action: null,
    };
  }
  return {
    title: "There's a mistake",
    body: "One of your marks doesn't match the solution. Want to see which one?",
    action: { kind: 'reveal', label: 'Show me' },
  };
}

/** The title, body and main action for the open hint, in the theme's words. */
export function hintSheetText(hint: HintView, board: Board, strings: ThemeStrings): HintSheetText {
  if (hint.kind === 'mistake') {
    return mistakeText(hint, board, strings);
  }
  if (hint.kind === 'step' && hint.step !== null) {
    return {
      title: 'Next step',
      body: explain(hint.step, board, strings),
      action: { kind: 'apply', label: applyLabel(hint.step.decisions, strings) },
    };
  }
  return {
    title: 'No simple step found',
    body: 'Nothing can be worked out from one row or column right now. Check your marks for mistakes instead.',
    action: { kind: 'check', label: 'Check' },
  };
}
