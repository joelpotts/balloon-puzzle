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
 * Decides how a clue is shown; every count is in squares (cells). Too few standing is "under",
 * too many kept is "brokenKept" (more removing can't fix it), otherwise too many standing is
 * "over".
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

/**
 * The short tag under a clue's target: "✓", "−2" (too many standing), "+2" (too few) or "!"
 * (kept pieces cover too many). The hatching and the ink fill carry the status too, so it never
 * rests on the tag alone.
 */
export function clueBadge({ kind, delta }: ClueDisplay): string {
  if (kind === 'exact') {
    return '✓';
  }
  if (kind === 'over') {
    return `−${delta}`;
  }
  return kind === 'under' ? `+${delta}` : '!';
}

/** Upper-cases the first letter. */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Row 3" or "Column 3", 1-based. */
export function lineName(line: LineEval): string {
  return `${line.line.axis === 'row' ? 'Row' : 'Column'} ${line.line.index + 1}`;
}

/** "1 square" or "3 squares": clues count the cells of a line, read out as squares (PLAN §6.5). */
export function squares(count: number): string {
  return `${count} ${count === 1 ? 'square' : 'squares'}`;
}

/**
 * Screen-reader text of a clue, 1-based, in squares (PLAN §6.5), e.g.
 * "Row 3: needs 4 squares, 6 standing, 2 too many".
 */
export function clueLabel(line: LineEval, strings: ThemeStrings): string {
  const name = lineName(line);
  const { kind, delta } = clueDisplay(line);
  const needs = `${name}: needs ${squares(line.target)}`;
  if (kind === 'exact') {
    return `${needs}, satisfied`;
  }
  if (kind === 'under') {
    return `${needs}, only ${line.standing} standing, too many ${strings.removed}`;
  }
  if (kind === 'brokenKept') {
    return `${needs}, ${line.standing} standing, ${strings.kept} ${strings.pieces} already cover too many squares`;
  }
  return `${needs}, ${line.standing} standing, ${delta} too many`;
}

/**
 * What a line still needs, in few words, for the desktop clue list: "needs 4, 2 too many",
 * "needs 4, done", "needs 4, 1 short" or "needs 4, kept already too many". Counts are squares.
 */
export function clueShortStatus(line: LineEval): string {
  const { kind, delta } = clueDisplay(line);
  const needs = `needs ${line.target}`;
  if (kind === 'exact') {
    return `${needs}, done`;
  }
  if (kind === 'under') {
    return `${needs}, ${delta} short`;
  }
  return kind === 'brokenKept' ? `${needs}, kept already too many` : `${needs}, ${delta} too many`;
}

/** A clue as one short line, e.g. "Row 3: needs 4, 2 too many". `clueLabel` stays the accessible name. */
export function clueShortText(line: LineEval): string {
  return `${lineName(line)}: ${clueShortStatus(line)}`;
}

/** Short status of a line for announcements, e.g. "Row 1: satisfied" or "Column 2: 1 square too many". */
export function lineStatusLabel(line: LineEval, strings: ThemeStrings): string {
  const name = lineName(line);
  const { kind, delta } = clueDisplay(line);
  if (kind === 'exact') {
    return `${name}: satisfied`;
  }
  if (kind === 'under') {
    return `${name}: too many ${strings.removed}`;
  }
  if (kind === 'brokenKept') {
    return `${name}: ${strings.kept} ${strings.pieces} cover too many squares`;
  }
  return `${name}: ${squares(delta)} too many`;
}

/** The word for a piece's state, as read out to the player. */
export function stateWord(state: Mark, strings: ThemeStrings): string {
  return {
    [Mark.UNKNOWN]: 'undecided',
    [Mark.REMOVED]: strings.removed,
    [Mark.KEPT]: strings.kept,
  }[state];
}

/** "row 3" or "columns 2 to 4": a 1-based span of `length` that starts at 0-based `start`. */
export function range(label: string, start: number, length: number): string {
  if (length === 1) {
    return `${label} ${start + 1}`;
  }
  return `${label}s ${start + 1} to ${start + length}`;
}

/** Why a piece is flagged on the board. Sighted players see a badge or outline; a screen reader hears this. */
export interface PieceFlags {
  /** Marked against the solution (Check, or a hint's "Show me"). */
  mistake?: boolean;
  /** One of the pieces the current hint is about. */
  highlighted?: boolean;
}

/** Appended to a label while the current hint is about that piece or clue. */
export const HINT_LABEL_WORDS = 'part of the hint';

/** The flag words appended to a piece's label: a mistake outranks a hint highlight. */
function flagWords(flags: PieceFlags): string[] {
  if (flags.mistake === true) {
    return ['mistake'];
  }
  return flags.highlighted === true ? [HINT_LABEL_WORDS] : [];
}

/** Screen-reader text of a piece, 1-based, e.g. "Piece, 2 wide by 1 tall, row 1, columns 1 to 2, undecided". */
export function pieceLabel(
  piece: Piece,
  state: Mark,
  strings: ThemeStrings,
  flags: PieceFlags = {},
): string {
  return [
    capitalize(strings.piece),
    `${piece.width} wide by ${piece.height} tall`,
    range('row', piece.row, piece.height),
    range('column', piece.col, piece.width),
    stateWord(state, strings),
    ...flagWords(flags),
  ].join(', ');
}
