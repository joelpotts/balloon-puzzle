import type { Board, Marks, Solution } from './types.js';
import { Mark } from './types.js';

/** Piece labels in order: A–Z, then a–z, then 0–9 (PLAN.md §3.3). */
const LABEL_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const TARGET_WIDTH = 2;
/** Row target (2 chars) plus 2 spaces. Also the width of the blank prefix when targets are hidden. */
const ROW_PREFIX_WIDTH = 4;
const CORNER = '+';
const WALL = '|';
const OPEN = ' ';
const EDGE_SEGMENT = '---';
const OPEN_SEGMENT = '   ';
const REMOVED_SYMBOL = '.';
const KEPT_SYMBOL = 'o';

/** Options for `toAscii`. Every option is optional. */
export interface AsciiOptions {
  /** Shows each piece's label in its top-left cell. Labels are left out above 62 pieces. Default false. */
  labels?: boolean;
  /** Marks per piece id. Removed pieces show `.` in every cell; kept pieces show `o` in their top-left cell. */
  marks?: Marks;
  /** Kept (true) or removed (false) per piece id. Used only when `marks` is not given. */
  solution?: Solution;
  /** Shows the column targets above the grid and the row targets on the left. Default true. */
  targets?: boolean;
}

/** What every drawing helper needs, worked out once per `toAscii` call. */
interface RenderPlan {
  board: Board;
  /** One mark per piece id; all `UNKNOWN` when neither `marks` nor `solution` is given. */
  marks: Marks;
  /** Label per piece id, or null when labels are off or there are too many pieces to label. */
  labels: readonly string[] | null;
  /** The text printed before each cell line, one entry per row. */
  rowPrefixes: readonly string[];
  showTargets: boolean;
}

/**
 * Draws a board as ASCII art (PLAN.md §3.3): column targets on top, row targets on the left,
 * and a wall wherever two neighbouring cells belong to different pieces.
 * Lines are joined with `\n`, with no trailing spaces and no trailing newline.
 *
 * @throws RangeError if `marks` or `solution` does not have one entry per piece.
 */
export function toAscii(board: Board, options: AsciiOptions = {}): string {
  const plan = planRender(board, options);
  const lines: string[] = [];
  if (plan.showTargets) {
    lines.push(columnTargetLine(board));
  }
  for (const [row, prefix] of plan.rowPrefixes.entries()) {
    lines.push(borderLine(plan, row));
    lines.push(cellLine(plan, row, prefix));
  }
  lines.push(borderLine(plan, board.puzzle.size));
  return lines.map(trimTrailingSpaces).join('\n');
}

function planRender(board: Board, options: AsciiOptions): RenderPlan {
  const pieceCount = board.puzzle.pieces.length;
  const showTargets = options.targets !== false;
  return {
    board,
    marks: resolveMarks(pieceCount, options),
    labels: options.labels === true ? labelsFor(pieceCount) : null,
    rowPrefixes: rowPrefixesFor(board, showTargets),
    showTargets,
  };
}

/** Marks come from `marks`, else from `solution`, else every piece is UNKNOWN. */
function resolveMarks(pieceCount: number, options: AsciiOptions): Marks {
  if (options.marks !== undefined) {
    return checkedMarks(pieceCount, options.marks);
  }
  if (options.solution !== undefined) {
    return checkedMarks(pieceCount, options.solution.map(keptToMark));
  }
  return new Array<Mark>(pieceCount).fill(Mark.UNKNOWN);
}

function checkedMarks(pieceCount: number, marks: Marks): Marks {
  if (marks.length !== pieceCount) {
    throw new RangeError(
      `toAscii: expected one mark per piece (${pieceCount}), got ${marks.length}`,
    );
  }
  return marks;
}

function keptToMark(isKept: boolean): Mark {
  return isKept ? Mark.KEPT : Mark.REMOVED;
}

/** Labels for pieces `0..pieceCount-1`, or null when there are more pieces than label characters. */
function labelsFor(pieceCount: number): readonly string[] | null {
  if (pieceCount > LABEL_CHARS.length) {
    return null;
  }
  return [...LABEL_CHARS].slice(0, pieceCount);
}

/** One prefix per row: the row target right-aligned, then 2 spaces; blanks when targets are hidden. */
function rowPrefixesFor(board: Board, showTargets: boolean): string[] {
  return board.puzzle.rowTargets.map((target) =>
    showTargets ? `${String(target).padStart(TARGET_WIDTH)}  ` : ' '.repeat(ROW_PREFIX_WIDTH),
  );
}

/**
 * Column targets, each right-aligned so its last digit sits above the cell centre.
 * Every column takes 4 characters, the first of which is the wall position, so the
 * centre of column `c` is at index `ROW_PREFIX_WIDTH + 4 * c + 2`.
 */
function columnTargetLine(board: Board): string {
  const slots = board.puzzle.colTargets.map(
    (target) => `${OPEN}${String(target).padStart(TARGET_WIDTH)}${OPEN}`,
  );
  return ' '.repeat(ROW_PREFIX_WIDTH) + slots.join('');
}

/** The horizontal line above `boundary` (0..size): corners, then a segment per column. */
function borderLine(plan: RenderPlan, boundary: number): string {
  const { size } = plan.board.puzzle;
  let line = ' '.repeat(ROW_PREFIX_WIDTH) + CORNER;
  for (let col = 0; col < size; col++) {
    line += hasWallAbove(plan.board, boundary, col) ? EDGE_SEGMENT : OPEN_SEGMENT;
    line += CORNER;
  }
  return line;
}

/** One cell row: the prefix, then each cell's 3-character content followed by a wall or a space. */
function cellLine(plan: RenderPlan, row: number, prefix: string): string {
  const { size } = plan.board.puzzle;
  let line = prefix + WALL;
  for (let col = 0; col < size; col++) {
    line += OPEN + cellSymbol(plan, row, col) + OPEN;
    line += hasWallLeft(plan.board, row, col + 1) ? WALL : OPEN;
  }
  return line;
}

/** The centre character of a cell: `.` for removed pieces, otherwise the label, `o` or blank. */
function cellSymbol(plan: RenderPlan, row: number, col: number): string {
  const pieceId = pieceAt(plan.board, row, col);
  const mark = plan.marks[pieceId] ?? Mark.UNKNOWN;
  if (mark === Mark.REMOVED) {
    return REMOVED_SYMBOL;
  }
  if (!isTopLeftCell(plan.board, row, col)) {
    return OPEN;
  }
  const label = plan.labels?.[pieceId];
  if (label !== undefined) {
    return label;
  }
  return mark === Mark.KEPT ? KEPT_SYMBOL : OPEN;
}

/** True when the horizontal line above row `boundary` is a piece edge at column `col`. */
function hasWallAbove(board: Board, boundary: number, col: number): boolean {
  if (boundary === 0 || boundary === board.puzzle.size) {
    return true;
  }
  return pieceAt(board, boundary - 1, col) !== pieceAt(board, boundary, col);
}

/** True when the vertical line left of column `boundary` (0..size) is a piece edge in `row`. */
function hasWallLeft(board: Board, row: number, boundary: number): boolean {
  if (boundary === 0 || boundary === board.puzzle.size) {
    return true;
  }
  return pieceAt(board, row, boundary - 1) !== pieceAt(board, row, boundary);
}

/**
 * A cell is the top-left cell of its piece when neither the cell above nor the cell to the left
 * belongs to the same piece. Pieces are rectangles, so only the top-left cell passes this test.
 */
function isTopLeftCell(board: Board, row: number, col: number): boolean {
  const pieceId = pieceAt(board, row, col);
  const sameAbove = row > 0 && pieceAt(board, row - 1, col) === pieceId;
  const sameLeft = col > 0 && pieceAt(board, row, col - 1) === pieceId;
  return !sameAbove && !sameLeft;
}

/** The piece covering a cell. The board is validated, so a cell outside it is a programmer error. */
function pieceAt(board: Board, row: number, col: number): number {
  const pieceId = board.cellPiece[row * board.puzzle.size + col];
  if (pieceId === undefined) {
    throw new RangeError(`toAscii: cell (${row}, ${col}) is outside the board`);
  }
  return pieceId;
}

function trimTrailingSpaces(line: string): string {
  return line.replace(/ +$/u, '');
}
