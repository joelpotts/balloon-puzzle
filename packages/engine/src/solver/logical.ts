import type { Board, Marks } from '../types.js';
import { Mark } from '../types.js';
import { createContext, findFirstStep, isContradictory, isSolved, runLoop } from './loop.js';
import { selectTechniques } from './techniques/index.js';
import type { LogicalResult, SolveOptions, Step } from './types.js';

export { applyStep, copyContext, createContext, runLoop } from './loop.js';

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

function allUnknown(board: Board): Marks {
  return board.puzzle.pieces.map(() => Mark.UNKNOWN);
}
