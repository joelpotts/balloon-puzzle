import { Mark } from '@game/engine';
import type { Board, Step } from '@game/engine';

import { capitalize } from '../components/board/boardLabels';
import type { ThemeStrings } from '../themes/types';

/** A decision a step proves: one piece becomes `REMOVED` or `KEPT`. */
export type Decision = Step['decisions'][number];

/** "row 4" or "column 3" for a line id, 1-based. */
export function lineName(board: Board, lineId: number): string {
  const line = board.lines[lineId];
  if (line === undefined) {
    return 'a line';
  }
  return `${line.axis === 'row' ? 'row' : 'column'} ${line.index + 1}`;
}

/** `lineName` with a capital letter, for the start of a sentence. */
export function lineTitle(board: Board, lineId: number): string {
  return capitalize(lineName(board, lineId));
}

/** "a", "a and b", "a, b and c". */
export function joinWords(items: readonly string[]): string {
  const last = items.at(-1);
  if (last === undefined) {
    return '';
  }
  if (items.length === 1) {
    return last;
  }
  return `${items.slice(0, -1).join(', ')} and ${last}`;
}

/** "row 1, column 2 and row 5". */
export function lineNames(board: Board, lineIds: readonly number[]): string {
  return joinWords(lineIds.map((lineId) => lineName(board, lineId)));
}

/** "1 square" or "3 squares": clues count cells, which the player reads as squares (PLAN §6.5). */
export function squaresOf(count: number): string {
  return `${count} ${count === 1 ? 'square' : 'squares'}`;
}

/** "1 more square" or "3 more squares". */
export function moreSquaresOf(count: number): string {
  return `${count} more ${count === 1 ? 'square' : 'squares'}`;
}

/** "1 balloon" or "3 balloons". */
export function piecesOf(count: number, strings: ThemeStrings): string {
  return `${count} ${count === 1 ? strings.piece : strings.pieces}`;
}

/** A number-valued entry of `step.detail`, or 0 when the engine left it out. */
export function numberDetail(step: Step, key: string): number {
  const value = step.detail[key];
  return typeof value === 'number' ? value : 0;
}

/** A list-valued entry of `step.detail`, or an empty list when the engine left it out. */
export function listDetail(step: Step, key: string): number[] {
  const value = step.detail[key];
  return Array.isArray(value) ? value : [];
}

/** The cells a piece covers in a line (its weight, PLAN §2); 0 when it does not touch it. */
export function weightInLine(board: Board, pieceId: number, lineId: number): number {
  const index = board.linePieces[lineId]?.indexOf(pieceId) ?? -1;
  return board.lineWeights[lineId]?.[index] ?? 0;
}

/** The theme's past-tense word for what a decision does to a piece. */
export function decidedWord(value: Mark, strings: ThemeStrings): string {
  return value === Mark.REMOVED ? strings.removed : strings.kept;
}

function countOfValue(decisions: readonly Decision[], value: Mark): number {
  return decisions.filter((decision) => decision.value === value).length;
}

/** "this balloon must be popped" or "2 balloons must be kept"; `null` when the count is 0. */
export function mustBe(count: number, value: Mark, strings: ThemeStrings): string | null {
  if (count === 0) {
    return null;
  }
  const subject = count === 1 ? `this ${strings.piece}` : piecesOf(count, strings);
  return `${subject} must be ${decidedWord(value, strings)}`;
}

/**
 * What the decisions do, e.g. "2 balloons must be popped and 1 must be kept".
 * Removed pieces come first.
 */
export function consequence(decisions: readonly Decision[], strings: ThemeStrings): string {
  const removed = mustBe(countOfValue(decisions, Mark.REMOVED), Mark.REMOVED, strings);
  const keptCount = countOfValue(decisions, Mark.KEPT);
  if (removed === null) {
    return mustBe(keptCount, Mark.KEPT, strings) ?? '';
  }
  if (keptCount === 0) {
    return removed;
  }
  return `${removed} and ${keptCount} must be ${strings.kept}`;
}

/** A short summary read out after Apply, e.g. "2 balloons popped, 1 balloon kept". */
export function decisionSummary(decisions: readonly Decision[], strings: ThemeStrings): string {
  const parts = [Mark.REMOVED, Mark.KEPT].flatMap((value) => {
    const count = countOfValue(decisions, value);
    return count === 0 ? [] : [`${piecesOf(count, strings)} ${decidedWord(value, strings)}`];
  });
  return parts.join(', ');
}
