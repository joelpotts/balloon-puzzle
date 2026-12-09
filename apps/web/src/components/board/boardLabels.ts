import { Mark } from '@game/engine';
import type { LineEval, Piece } from '@game/engine';

import type { ThemeStrings } from '../../themes/types';

/** What a clue cell shows next to its target (PLAN §6.5). */
export type ClueKind = 'over' | 'exact' | 'under' | 'brokenKept';

/** A clue's display kind and the number shown in its badge (0 when there is none). */
export interface ClueDisplay {
  kind: ClueKind;
  delta: number;
}

/**
 * Decides how a clue is shown. Too few standing is "under", too many kept is "brokenKept"
 * (more removing can't fix it), otherwise too many standing is "over".
 */
export function clueDisplay(line: LineEval): ClueDisplay {
  if (line.status === 'exact') {
    return { kind: 'exact', delta: 0 };
  }
  if (line.status === 'under') {
    return { kind: 'under', delta: line.target - line.standing };
  }
  if (line.kept > line.target) {
    return { kind: 'brokenKept', delta: line.kept - line.target };
  }
  return { kind: 'over', delta: line.standing - line.target };
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Screen-reader text of a clue, 1-based (PLAN §6.5). */
export function clueLabel(line: LineEval, strings: ThemeStrings): string {
  const name = `${line.line.axis === 'row' ? 'Row' : 'Column'} ${line.line.index + 1}`;
  const { kind, delta } = clueDisplay(line);
  const needs = `${name}: needs ${line.target}`;
  if (kind === 'exact') {
    return `${needs}, satisfied`;
  }
  if (kind === 'under') {
    return `${needs}, only ${line.standing} standing, too many ${strings.removed}`;
  }
  if (kind === 'brokenKept') {
    return `${needs}, ${line.standing} standing, too many marked as ${strings.kept}`;
  }
  return `${needs}, ${line.standing} standing, ${strings.remove} ${delta} more`;
}

function range(label: string, start: number, length: number): string {
  if (length === 1) {
    return `${label} ${start + 1}`;
  }
  return `${label}s ${start + 1} to ${start + length}`;
}

/** Screen-reader text of a piece, 1-based, e.g. "Piece, 2 wide by 1 tall, row 1, columns 1 to 2, undecided". */
export function pieceLabel(piece: Piece, state: Mark, strings: ThemeStrings): string {
  const stateWord = {
    [Mark.UNKNOWN]: 'undecided',
    [Mark.REMOVED]: strings.removed,
    [Mark.KEPT]: strings.kept,
  }[state];
  return [
    capitalize(strings.piece),
    `${piece.width} wide by ${piece.height} tall`,
    range('row', piece.row, piece.height),
    range('column', piece.col, piece.width),
    stateWord,
  ].join(', ');
}
