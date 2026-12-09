import type { Board, LineRef, Marks, Solution } from './types.js';
import { Mark } from './types.js';

/** How a line's standing cells compare with its target: below, equal to, or above it. */
export type LineStatus = 'under' | 'exact' | 'over';

/** One row or column checked against its target; every count is in cells (PLAN.md §3.2). */
export interface LineEval {
  line: LineRef;
  target: number;
  /** Cells of the line covered by `UNKNOWN` or `KEPT` pieces (PLAN.md §2). */
  standing: number;
  /** Cells of the line covered by `KEPT` pieces. */
  kept: number;
  /** Cells of the line covered by `UNKNOWN` pieces. */
  unknown: number;
  status: LineStatus;
  /** Provably wrong: kept cells above the target, or standing cells below it. */
  broken: boolean;
}

/** Every line's evaluation, rows first and then columns, plus whether the board is solved. */
export interface Evaluation {
  lines: LineEval[];
  solved: boolean;
}

/**
 * Counts, for each row and column, the cells covered by kept pieces. A kept piece adds its
 * width to every row it crosses and its height to every column (PLAN.md §2 fact 1). Used to
 * derive clues from a solution.
 */
export function computeTargets(board: Board, kept: Solution): { rows: number[]; cols: number[] } {
  const { size } = board.puzzle;
  const counts = board.lines.map((_, lineId) => countKeptCells(board, kept, lineId));
  return { rows: counts.slice(0, size), cols: counts.slice(size) };
}

/**
 * Evaluates every line against its target. Runs on every click, so it loops over the
 * precomputed `linePieces` and allocates only the result objects. See PLAN.md §3.10.
 */
export function evaluate(board: Board, marks: Marks): Evaluation {
  const lines: LineEval[] = [];
  let solved = true;
  for (const [lineId, line] of board.lines.entries()) {
    const lineEval = evaluateLine(board, marks, lineId, line);
    lines.push(lineEval);
    if (lineEval.standing !== lineEval.target) {
      solved = false;
    }
  }
  return { lines, solved };
}

/**
 * True when every line has exactly as many standing cells as its target.
 * KEPT marks are not required to win.
 */
export function isSolved(board: Board, marks: Marks): boolean {
  // OPEN-QUESTION Q2: the win counts standing cells only; kept marks stay optional (PLAN.md §11).
  return evaluate(board, marks).solved;
}

/**
 * Lists the pieces the player marked against the solution: a `REMOVED` piece the solution
 * keeps, or a `KEPT` piece the solution removes. Ids are ascending. `UNKNOWN` is never a mistake.
 */
export function findMistakes(board: Board, marks: Marks, solution: Solution): number[] {
  const mistakes: number[] = [];
  for (let pieceId = 0; pieceId < board.puzzle.pieces.length; pieceId++) {
    if (isMistake(marks[pieceId], solution[pieceId] === true)) {
      mistakes.push(pieceId);
    }
  }
  return mistakes;
}

function evaluateLine(board: Board, marks: Marks, lineId: number, line: LineRef): LineEval {
  const target = targetOfLine(board, lineId);
  const pieceIds = piecesOfLine(board, lineId);
  const weights = weightsOfLine(board, lineId);
  let kept = 0;
  let unknown = 0;
  for (let index = 0; index < pieceIds.length; index++) {
    const mark = marks[pieceIds[index]!];
    if (mark === Mark.KEPT) {
      kept += weights[index]!;
    } else if (mark === Mark.UNKNOWN) {
      unknown += weights[index]!;
    }
  }
  const standing = kept + unknown;
  return {
    line,
    target,
    standing,
    kept,
    unknown,
    status: statusOf(standing, target),
    broken: kept > target || standing < target,
  };
}

function countKeptCells(board: Board, kept: Solution, lineId: number): number {
  const pieceIds = piecesOfLine(board, lineId);
  const weights = weightsOfLine(board, lineId);
  let cells = 0;
  for (let index = 0; index < pieceIds.length; index++) {
    if (kept[pieceIds[index]!] === true) {
      cells += weights[index]!;
    }
  }
  return cells;
}

function statusOf(standing: number, target: number): LineStatus {
  if (standing < target) {
    return 'under';
  }
  if (standing === target) {
    return 'exact';
  }
  return 'over';
}

function isMistake(mark: Mark | undefined, isKeptInSolution: boolean): boolean {
  if (mark === Mark.REMOVED) {
    return isKeptInSolution;
  }
  if (mark === Mark.KEPT) {
    return !isKeptInSolution;
  }
  return false;
}

/** Piece ids touching a line. Line ids come from a board built by `buildBoard`, so they exist. */
function piecesOfLine(board: Board, lineId: number): number[] {
  return board.linePieces[lineId]!;
}

/** The weights of `piecesOfLine`, in the same order. */
function weightsOfLine(board: Board, lineId: number): number[] {
  return board.lineWeights[lineId]!;
}

/** The clue of a line. `buildBoard` checks that both target lists have `size` entries. */
function targetOfLine(board: Board, lineId: number): number {
  const { size, rowTargets, colTargets } = board.puzzle;
  return lineId < size ? rowTargets[lineId]! : colTargets[lineId - size]!;
}
