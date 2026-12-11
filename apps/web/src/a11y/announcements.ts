import { Mark } from '@game/engine';
import type { Board, Evaluation, Marks } from '@game/engine';

import { capitalize, lineStatusLabel, stateWord } from '../components/board/boardLabels';
import type { ThemeStrings } from '../themes/types';

/** What the announcements read from: the board, how its lines stand now, and the theme words. */
export interface AnnouncementContext {
  board: Board;
  evaluation: Evaluation;
  strings: ThemeStrings;
  /**
   * Whether to say how the lines the move touched stand. False when clue progress is off, so
   * screen-reader players get the same difficulty (PLAN §6.5). Defaults to true.
   */
  showLineStatus?: boolean;
}

/** Which way a history step went. */
export type HistoryStep = 'Undone' | 'Redone';

/** "Row 1: satisfied. Column 2: remove 1 more." for the lines the given pieces touch. */
function lineStatuses(context: AnnouncementContext, pieceIds: readonly number[]): string {
  const { board, evaluation, strings, showLineStatus = true } = context;
  if (!showLineStatus) {
    return '';
  }
  const lineIds = new Set(pieceIds.flatMap((pieceId) => board.pieceLines[pieceId] ?? []));
  return [...lineIds]
    .sort((a, b) => a - b)
    .map((lineId) => evaluation.lines[lineId])
    .flatMap((line) => (line === undefined ? [] : [`${lineStatusLabel(line, strings)}.`]))
    .join(' ');
}

/** What is said after a move, e.g. "Removed. Row 1: satisfied. Column 2: remove 1 more." */
export function moveAnnouncement(
  context: AnnouncementContext,
  marks: Marks,
  pieceId: number,
): string {
  const word = stateWord(marks[pieceId] ?? Mark.UNKNOWN, context.strings);
  return `${capitalize(word)}. ${lineStatuses(context, [pieceId])}`.trim();
}

/** Indices where two mark lists differ. */
function changedPieces(before: Marks, after: Marks): number[] {
  return after.flatMap((mark, pieceId) => (before[pieceId] === mark ? [] : [pieceId]));
}

/**
 * What is said after an undo or redo, e.g. "Undone: row 1, column 2 undecided. Row 1: …".
 * Returns `null` when nothing changed. A step that changed several pieces (a reset) is
 * summarised by a count.
 */
export function historyAnnouncement(
  step: HistoryStep,
  context: AnnouncementContext,
  before: Marks,
  after: Marks,
): string | null {
  const { board, strings } = context;
  const changed = changedPieces(before, after);
  const [pieceId] = changed;
  const piece = pieceId === undefined ? undefined : board.puzzle.pieces[pieceId];
  if (pieceId === undefined || piece === undefined) {
    return null;
  }
  if (changed.length > 1) {
    return `${step}: ${changed.length} ${strings.pieces} changed.`;
  }
  const state = stateWord(after[pieceId] ?? Mark.UNKNOWN, strings);
  const lines = lineStatuses(context, [pieceId]);
  return `${step}: row ${piece.row + 1}, column ${piece.col + 1} ${state}. ${lines}`.trim();
}
