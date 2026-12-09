import type { Board, Mark, Marks } from '../types.js';

/** Every technique the solver knows, cheapest first (PLAN.md §3.2 and §4). */
export type TechniqueId =
  | 'line-empty-full'
  | 'line-saturation'
  | 'line-fit'
  | 'pair-subset'
  | 'pair-overlap'
  | 'triple-window'
  | 'band-sum'
  | 'contradiction';

/** One explainable deduction: the lines it reasons about and the pieces it decides. */
export interface Step {
  technique: TechniqueId;
  level: number;
  /** Line ids used as premises. */
  lines: number[];
  /** Contradiction only. */
  assumption?: { piece: number; value: Mark };
  /** What this step proves, in ascending piece id. */
  decisions: { piece: number; value: Mark }[];
  /** Numbers needed to explain the step (needs, bounds, ...). */
  detail: Record<string, number | number[]>;
}

/** The outcome of running the logical solver. */
export interface LogicalResult {
  status: 'solved' | 'stuck' | 'contradiction';
  marks: Marks;
  steps: Step[];
}

/** Options for `solveLogically` and `nextStep`. */
export interface SolveOptions {
  /** Highest technique level that may be used. Default: no cap. */
  maxLevel?: number;
  /** Use exactly these techniques, even ones that are off by default. */
  enabled?: TechniqueId[];
  /** Default: every piece `UNKNOWN`. */
  startMarks?: Marks;
  /** Safety stop that returns `stuck`. Default 10,000. */
  stepLimit?: number;
}

/**
 * What a technique sees: the board, the current marks, and for every line (by line id) its
 * `target`, its `need` (target minus the cells of kept pieces), its `unknown` piece ids
 * (ascending) and their `unknownWeights` (cells in that line, same order). Every count is in
 * cells (PLAN.md §3.6). The solver recomputes the per-line arrays after every applied step, so
 * techniques only read them.
 */
export interface SolverContext {
  board: Board;
  marks: Marks;
  target: number[];
  need: number[];
  unknown: number[][];
  unknownWeights: number[][];
}

/** A deduction rule that plugs into the solver loop. */
export interface Technique {
  id: TechniqueId;
  /** 1 (cheapest) to 5. */
  level: number;
  /** Returns the first step this technique finds in canonical order (line ids ascending), or null. */
  find(ctx: SolverContext): Step | null;
}

/** A technique plus whether it runs when `SolveOptions.enabled` is not given. */
export interface TechniqueEntry {
  technique: Technique;
  defaultEnabled: boolean;
}
