import type { Board, Marks } from '../types.js';
import { Mark } from '../types.js';
import { selectTechniques } from './techniques/index.js';
import type { LogicalResult, SolveOptions, SolverContext, Step, Technique } from './types.js';

const DEFAULT_STEP_LIMIT = 10_000;

/**
 * Solves the way a person would: always applies the cheapest available deduction, then starts
 * again from the cheapest technique, and records every step. See PLAN.md §3.6.
 */
export function solveLogically(board: Board, options: SolveOptions = {}): LogicalResult {
  const marks = options.startMarks ?? allUnknown(board);
  const ctx = createContext(board, marks);
  const techniques = selectTechniques(options);
  const { status, steps } = runLoop(ctx, techniques, options.stepLimit ?? DEFAULT_STEP_LIMIT);
  return { status, marks: ctx.marks, steps };
}

/**
 * Returns the first step the solver would take from these marks, or null when the puzzle is
 * solved, contradictory or stuck for the allowed techniques. Used for hints (PLAN.md §3.9).
 */
export function nextStep(board: Board, marks: Marks, options: SolveOptions = {}): Step | null {
  const ctx = createContext(board, marks);
  if (isContradictory(ctx) || isSolved(ctx)) {
    return null;
  }
  return findFirstStep(ctx, selectTechniques(options));
}

/**
 * Builds a solver context from marks. The context owns a copy of the marks, so applying steps
 * to it never changes the caller's array.
 */
export function createContext(board: Board, marks: Marks): SolverContext {
  const { size, rowTargets, colTargets } = board.puzzle;
  const target = [...rowTargets, ...colTargets];
  const ctx: SolverContext = {
    board,
    marks: [...marks],
    target,
    need: new Array<number>(size * 2).fill(0),
    unknown: board.lines.map(() => []),
  };
  for (const lineId of board.lines.keys()) {
    refreshLine(ctx, lineId);
  }
  return ctx;
}

/** An independent copy of a context, for techniques that try an assumption (contradiction). */
export function copyContext(ctx: SolverContext): SolverContext {
  return {
    board: ctx.board,
    marks: [...ctx.marks],
    target: ctx.target,
    need: [...ctx.need],
    unknown: ctx.unknown.map((pieceIds) => [...pieceIds]),
  };
}

/**
 * Runs the loop on `ctx`, applying steps to it (so pass a copy to keep the original).
 * A line is inconsistent when `need` is below 0 or above its unknown count.
 */
export function runLoop(
  ctx: SolverContext,
  techniques: readonly Technique[],
  stepLimit: number,
): { status: LogicalResult['status']; steps: Step[] } {
  const steps: Step[] = [];
  for (;;) {
    // Check the outcome before the limit, so a puzzle solved in exactly `stepLimit` steps
    // is reported as solved, not stuck.
    if (isContradictory(ctx)) {
      return { status: 'contradiction', steps };
    }
    if (isSolved(ctx)) {
      return { status: 'solved', steps };
    }
    if (steps.length >= stepLimit) {
      return { status: 'stuck', steps };
    }
    const step = findFirstStep(ctx, techniques);
    if (!step) {
      return { status: 'stuck', steps };
    }
    applyStep(ctx, step);
    steps.push(step);
  }
}

/** Applies a step's decisions to the context and refreshes the lines they touch. */
export function applyStep(ctx: SolverContext, step: Step): void {
  const touchedLines = new Set<number>();
  for (const { piece, value } of step.decisions) {
    ctx.marks[piece] = value;
    for (const lineId of ctx.board.pieceLines[piece]!) {
      touchedLines.add(lineId);
    }
  }
  for (const lineId of touchedLines) {
    refreshLine(ctx, lineId);
  }
}

function findFirstStep(ctx: SolverContext, techniques: readonly Technique[]): Step | null {
  for (const technique of techniques) {
    const step = technique.find(ctx);
    if (step) {
      return step;
    }
  }
  return null;
}

function refreshLine(ctx: SolverContext, lineId: number): void {
  let kept = 0;
  const unknown: number[] = [];
  for (const pieceId of ctx.board.linePieces[lineId]!) {
    const mark = ctx.marks[pieceId];
    if (mark === Mark.KEPT) {
      kept++;
    } else if (mark === Mark.UNKNOWN) {
      unknown.push(pieceId);
    }
  }
  ctx.need[lineId] = ctx.target[lineId]! - kept;
  ctx.unknown[lineId] = unknown;
}

function isContradictory(ctx: SolverContext): boolean {
  return ctx.need.some((need, lineId) => need < 0 || need > ctx.unknown[lineId]!.length);
}

function isSolved(ctx: SolverContext): boolean {
  return !ctx.marks.includes(Mark.UNKNOWN);
}

function allUnknown(board: Board): Marks {
  return board.puzzle.pieces.map(() => Mark.UNKNOWN);
}
