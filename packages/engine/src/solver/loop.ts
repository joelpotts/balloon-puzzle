import type { Board, Marks } from '../types.js';
import { Mark } from '../types.js';
import type { LogicalResult, SolverContext, Step, Technique } from './types.js';

// The solver context and loop live apart from `logical.ts` (which picks techniques from the
// registry) so that the contradiction technique can run the loop without an import cycle.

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
    unknownWeights: board.lines.map(() => []),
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
    unknownWeights: ctx.unknownWeights.map((weights) => [...weights]),
  };
}

/**
 * Runs the loop on `ctx`, applying steps to it (so pass a copy to keep the original).
 * A line is inconsistent when no subset of its unknown pieces covers exactly `need` cells.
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
export function applyStep(ctx: SolverContext, step: Pick<Step, 'decisions'>): void {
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

/** The first step any of the techniques finds, trying them in order. */
export function findFirstStep(ctx: SolverContext, techniques: readonly Technique[]): Step | null {
  for (const technique of techniques) {
    const step = technique.find(ctx);
    if (step) {
      return step;
    }
  }
  return null;
}

/**
 * The lowest line id that is inconsistent, or -1 if none. A line is consistent iff its `need`
 * is the weight sum of some subset of its unknown pieces (PLAN.md §3.6 "Constraint model").
 */
export function findBrokenLine(ctx: SolverContext): number {
  return ctx.need.findIndex((need, lineId) => !canCoverExactly(ctx.unknownWeights[lineId]!, need));
}

/**
 * True when some subset of `weights` adds up to exactly `cells`. A bitset subset-sum: bit `s`
 * of `reachable` is set when some subset sums to `s`. Lines hold at most 15 cells, so the
 * sums fit in one 32-bit integer.
 */
export function canCoverExactly(weights: readonly number[], cells: number): boolean {
  if (cells < 0) {
    return false;
  }
  let reachable = 1;
  for (const weight of weights) {
    reachable |= reachable << weight;
  }
  return (reachable & (1 << cells)) !== 0;
}

/** True when some line can no longer reach its target. */
export function isContradictory(ctx: SolverContext): boolean {
  return findBrokenLine(ctx) !== -1;
}

/** True when no piece is `UNKNOWN`. */
export function isSolved(ctx: SolverContext): boolean {
  return !ctx.marks.includes(Mark.UNKNOWN);
}

function refreshLine(ctx: SolverContext, lineId: number): void {
  const pieceIds = ctx.board.linePieces[lineId]!;
  const weights = ctx.board.lineWeights[lineId]!;
  let keptCells = 0;
  const unknown: number[] = [];
  const unknownWeights: number[] = [];
  for (let index = 0; index < pieceIds.length; index++) {
    const mark = ctx.marks[pieceIds[index]!];
    if (mark === Mark.KEPT) {
      keptCells += weights[index]!;
    } else if (mark === Mark.UNKNOWN) {
      unknown.push(pieceIds[index]!);
      unknownWeights.push(weights[index]!);
    }
  }
  ctx.need[lineId] = ctx.target[lineId]! - keptCells;
  ctx.unknown[lineId] = unknown;
  ctx.unknownWeights[lineId] = unknownWeights;
}
