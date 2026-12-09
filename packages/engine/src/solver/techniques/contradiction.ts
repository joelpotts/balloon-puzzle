import { Mark } from '../../types.js';
import { applyStep, copyContext, findBrokenLine, runLoop } from '../loop.js';
import type { SolverContext, Step, Technique } from '../types.js';

/** The highest technique level used to propagate an assumption (PLAN.md §4 T7: levels ≤ 3). */
export const PROPAGATION_MAX_LEVEL = 3;
/** Propagating one assumption gives up (finding nothing) after this many steps. */
export const PROPAGATION_STEP_LIMIT = 200;
/** `detail.chainPieces` keeps only the first this-many pieces decided during propagation. */
export const MAX_CHAIN_PIECES = 20;

/** The values tried for each piece, in this order (BP-12 spec). */
const ASSUMED_VALUES: readonly Mark[] = [Mark.KEPT, Mark.REMOVED];

/** One assumption: piece `piece` is `value`. */
export interface Assumption {
  piece: number;
  value: Mark;
}

/**
 * T7: assumes each unknown piece (ascending id) is KEPT, then REMOVED, and propagates with
 * `propagators` (the level ≤ 3 techniques). When a line breaks, the piece must have the other
 * value. Depth 1 only: propagators never include this technique, so assumptions never nest.
 * See PLAN.md §4 T7.
 */
export function findContradiction(
  ctx: SolverContext,
  propagators: readonly Technique[],
  stepLimit: number = PROPAGATION_STEP_LIMIT,
): Step | null {
  for (const [piece, mark] of ctx.marks.entries()) {
    if (mark !== Mark.UNKNOWN) {
      continue;
    }
    for (const value of ASSUMED_VALUES) {
      const step = tryAssumption(ctx, { piece, value }, propagators, stepLimit);
      if (step) {
        return step;
      }
    }
  }
  return null;
}

/**
 * Propagates one assumption on a copy of the context. Returns the contradiction step when a
 * line breaks within `stepLimit` propagation steps, otherwise null.
 */
export function tryAssumption(
  ctx: SolverContext,
  assumption: Assumption,
  propagators: readonly Technique[],
  stepLimit: number,
): Step | null {
  const trial = copyContext(ctx);
  applyStep(trial, { decisions: [assumption] });
  const { status, steps } = runLoop(trial, propagators, stepLimit);
  if (status !== 'contradiction') {
    return null;
  }
  const brokenLine = findBrokenLine(trial);
  return {
    technique: 'contradiction',
    level: 5,
    lines: [brokenLine],
    assumption,
    decisions: [{ piece: assumption.piece, value: oppositeOf(assumption.value) }],
    detail: { chainLength: steps.length, brokenLine, chainPieces: chainPiecesOf(steps) },
  };
}

/** The pieces the propagation decided, in the order it decided them, capped for hint text. */
export function chainPiecesOf(steps: readonly Step[]): number[] {
  return steps
    .flatMap(({ decisions }) => decisions.map(({ piece }) => piece))
    .slice(0, MAX_CHAIN_PIECES);
}

function oppositeOf(value: Mark): Mark {
  return value === Mark.KEPT ? Mark.REMOVED : Mark.KEPT;
}
