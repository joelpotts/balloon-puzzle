import { Mark } from '@game/engine';
import type { Board, Grade, Step, TechniqueId } from '@game/engine';

/** Piece labels as `toAscii` letters them (PLAN.md §3.3). */
const LABEL_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** Short technique names for the text output (PLAN.md §5 sample uses `saturation`). */
const TECHNIQUE_SHORT_NAMES: Readonly<Record<TechniqueId, string>> = {
  'line-empty-full': 'empty-full',
  'line-saturation': 'saturation',
  'line-fit': 'line-fit',
  'pair-subset': 'subset',
  'pair-overlap': 'pair-overlap',
  'triple-window': 'triple',
  'band-sum': 'band-sum',
  contradiction: 'contradiction',
};

/** Every technique in the solver's registry order (PLAN.md §4), for per-technique reports. */
export const TECHNIQUES_IN_ORDER = Object.keys(TECHNIQUE_SHORT_NAMES) as readonly TechniqueId[];

/** Human-readable name of a piece: its `toAscii` letter, or its 1-based number above 62 pieces. */
export function pieceName(pieceId: number, pieceCount: number): string {
  if (pieceCount > LABEL_CHARS.length) {
    return String(pieceId + 1);
  }
  return LABEL_CHARS[pieceId] ?? String(pieceId + 1);
}

/** Axis and 1-based number of a line id (rows come first, then columns). */
function describeLine(lineId: number, board: Board): { axis: 'row' | 'col'; number: number } {
  const { size } = board.puzzle;
  return lineId < size
    ? { axis: 'row', number: lineId + 1 }
    : { axis: 'col', number: lineId - size + 1 };
}

/** Names one line, such as `row 4`. */
export function lineName(lineId: number, board: Board): string {
  const { axis, number } = describeLine(lineId, board);
  return `${axis} ${String(number)}`;
}

/** Names several lines, grouped by axis: `rows 2,3`, or `row 2 col 3` for a mixed pair. */
export function linesText(lineIds: readonly number[], board: Board): string {
  const described = lineIds.map((lineId) => describeLine(lineId, board));
  const groups: string[] = [];
  for (const axis of ['row', 'col'] as const) {
    const numbers = described.filter((line) => line.axis === axis).map((line) => line.number);
    if (numbers.length > 0) {
      groups.push(`${axis}${numbers.length > 1 ? 's' : ''} ${numbers.join(',')}`);
    }
  }
  return groups.join(' ');
}

/** `keep C; pop I`: what a step decides, kept pieces first. */
export function decisionsText(step: Step, pieceCount: number): string {
  const namesWith = (value: Mark): string[] =>
    step.decisions
      .filter((decision) => decision.value === value)
      .map((decision) => pieceName(decision.piece, pieceCount));
  const groups = [
    { word: 'keep', names: namesWith(Mark.KEPT) },
    { word: 'pop', names: namesWith(Mark.REMOVED) },
  ];
  return groups
    .filter((group) => group.names.length > 0)
    .map((group) => `${group.word} ${group.names.join(' ')}`)
    .join('; ');
}

/** The short name of a technique for the text output. */
export function techniqueShortName(technique: TechniqueId): string {
  return TECHNIQUE_SHORT_NAMES[technique];
}

/** The JSON form of a step: 1-based line names, lettered pieces, `kept`/`removed` values. */
export function stepToJson(step: Step, board: Board): object {
  const pieceCount = board.puzzle.pieces.length;
  return {
    technique: step.technique,
    level: step.level,
    lines: step.lines.map((lineId) => lineName(lineId, board)),
    decisions: step.decisions.map((decision) => ({
      piece: pieceName(decision.piece, pieceCount),
      value: decision.value === Mark.KEPT ? 'kept' : 'removed',
    })),
  };
}

/** `grade: medium (score 15, max level 3)`, the last line of the text output. */
export function gradeLine(grade: Grade): string {
  return `grade: ${grade.tier} (score ${String(grade.score)}, max level ${String(grade.maxLevel)})`;
}
