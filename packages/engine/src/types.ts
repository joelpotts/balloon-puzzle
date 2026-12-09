/** Per-piece state: `UNKNOWN` counts as standing, `REMOVED` does not (PLAN.md §2). */
export const Mark = { UNKNOWN: 0, REMOVED: 1, KEPT: 2 } as const;
export type Mark = (typeof Mark)[keyof typeof Mark];

/** An axis-aligned rectangle of cells. */
export interface Piece {
  /** Equals the index in `Puzzle.pieces`; canonical order is row-major by top-left cell. */
  id: number;
  /** Top-left cell, 0-based. */
  row: number;
  col: number;
  width: number;
  height: number;
}

/** An N×N grid perfectly tiled by pieces, plus the target of every row and column. */
export interface Puzzle {
  /** N (the grid is N×N): 3..15 accepted, 5..12 generated. */
  size: number;
  /** Canonical order, a perfect tiling. */
  pieces: Piece[];
  /** Length N; each counts the row's cells covered by standing pieces. */
  rowTargets: number[];
  /** Length N; each counts the column's cells covered by standing pieces. */
  colTargets: number[];
}

/** `solution[pieceId]` is true when the piece is kept. */
export type Solution = boolean[];

/** Player or solver state, indexed by piece id. */
export type Marks = Mark[];

/** Whether a line is a row or a column. */
export type Axis = 'row' | 'col';

/** One row or column, 0-based. */
export interface LineRef {
  axis: Axis;
  index: number;
}

/** Difficulty tier, easiest first (PLAN.md §3.8). */
export type Tier = 'easy' | 'medium' | 'hard' | 'expert';

/**
 * A puzzle plus derived indices; build once with `buildBoard` and reuse everywhere.
 * Line ids are rows `0..N-1` followed by columns `N..2N-1`.
 */
export interface Board {
  puzzle: Puzzle;
  /** Line id to line; rows first, then columns. */
  lines: LineRef[];
  /** Line id to the ids of the pieces touching it, ascending. */
  linePieces: number[][];
  /**
   * Line id to the weight of each piece in `linePieces` (same order): the cells it covers in
   * that line, its width in a row and its height in a column (PLAN.md §2).
   */
  lineWeights: number[][];
  /** Piece id to the ids of the lines it touches, ascending. */
  pieceLines: number[][];
  /** `row * size + col` to the id of the piece covering that cell. */
  cellPiece: number[];
}

/** The outcome of anything driven by untrusted input: a value, or an error to show. Never thrown. */
export type Result<T, E = EngineError> = { ok: true; value: T } | { ok: false; error: E };

/** A failure that callers can branch on (`code`) and show to people (`message`). */
export interface EngineError {
  /** UPPER_SNAKE_CASE, stable. */
  code: string;
  message: string;
  /** Where in the input the problem is, e.g. `pieces[3]`. */
  path?: string;
}
