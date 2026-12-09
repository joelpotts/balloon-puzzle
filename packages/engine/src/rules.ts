import type { Board, LineRef, Marks, Solution } from './types.js';
import { Mark } from './types.js';

/** How a line's standing count compares with its target: below, equal to, or above it. */
export type LineStatus = 'under' | 'exact' | 'over';

/** One row or column checked against its target (PLAN.md §3.2). */
export interface LineEval {
  line: LineRef;
  target: number;
  /** Pieces touching the line that are `UNKNOWN` or `KEPT` (PLAN.md §2). */
  standing: number;
  /** Pieces touching the line that are `KEPT`. */
  kept: number;
  /** Pieces touching the line that are `UNKNOWN`. */
  unknown: number;
  status: LineStatus;
  /** Provably wrong: more kept pieces than the target, or fewer standing pieces than the target. */
  broken: boolean;
}

/** Every line's evaluation, rows first and then columns, plus whether the board is solved. */
export interface Evaluation {
  lines: LineEval[];
  solved: boolean;
}

/**
 * Counts, for each row and column, the kept pieces touching it. A piece counts once per line
 * it touches, whatever its size (PLAN.md §2 fact 1). Used to derive clues from a solution.
 */
export function computeTargets(board: Board, kept: Solution): { rows: number[]; cols: number[] } {
  const { size } = board.puzzle;
  const counts = board.lines.map((_, lineId) => countKeptOnLine(board, kept, lineId));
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
 * True when every line has exactly as many standing pieces as its target.
 * KEPT marks are not required to win.
 */
export function isSolved(board: Board, marks: Marks): boolean {
  // OPEN-QUESTION Q2: the win counts standing pieces only; kept marks stay optional (PLAN.md §11).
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
  let kept = 0;
  let unknown = 0;
  for (const pieceId of piecesOfLine(board, lineId)) {
    const mark = marks[pieceId];
    if (mark === Mark.KEPT) {
      kept++;
    } else if (mark === Mark.UNKNOWN) {
      unknown++;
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

function countKeptOnLine(board: Board, kept: Solution, lineId: number): number {
  let count = 0;
  for (const pieceId of piecesOfLine(board, lineId)) {
    if (kept[pieceId] === true) {
      count++;
    }
  }
  return count;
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

/** The clue of a line. `buildBoard` checks that both target lists have `size` entries. */
function targetOfLine(board: Board, lineId: number): number {
  const { size, rowTargets, colTargets } = board.puzzle;
  return lineId < size ? rowTargets[lineId]! : colTargets[lineId - size]!;
}
