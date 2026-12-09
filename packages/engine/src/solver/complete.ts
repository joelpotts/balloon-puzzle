import type { Board, Marks, Solution } from '../types.js';
import { Mark } from '../types.js';

const DEFAULT_LIMIT = 2;
const DEFAULT_NODE_LIMIT = 2_000_000;
const NO_LINE = -1;

/** Options for `countSolutions`. */
export interface CountSolutionsOptions {
  /** Search nodes to visit before giving up with `exhausted: false`. Default 2,000,000. */
  nodeLimit?: number;
  /** `KEPT` and `REMOVED` marks are fixed; `UNKNOWN` pieces are searched. Default all `UNKNOWN`. */
  startMarks?: Marks;
}

/** What `countSolutions` found. */
export interface CountSolutionsResult {
  /** Solutions found, at most `limit`. */
  count: number;
  /** The solutions, in discovery order. */
  solutions: Solution[];
  /** True when the search was complete, so `count` is exact up to `limit`; false when `nodeLimit` was hit. */
  exhausted: boolean;
}

/**
 * Search state for one `countSolutions` call. The search mutates it in place and undoes its
 * changes through the trail, so no node copies an array.
 *
 * Perf: the per-piece and per-line arrays are typed arrays (fixed size, no boxing, cheap to
 * index in the inner loops). They hold small integers only.
 */
interface SearchState {
  board: Board;
  /** Piece id to `Mark`. */
  marks: Uint8Array;
  /** Piece id to its width: its weight in every row it crosses. */
  widths: Int32Array;
  /** Piece id to its height: its weight in every column it crosses. */
  heights: Int32Array;
  /** Line id to the cells covered by `KEPT` pieces. */
  keptCells: Int32Array;
  /** Line id to the cells covered by `UNKNOWN` pieces (the line's `cap`). */
  unknownCells: Int32Array;
  /** Line id to its target. */
  targets: Int32Array;
  /** Pieces assigned so far, oldest first; undo pops from the end. */
  trail: Int32Array;
  trailLength: number;
  /** Lines whose counters changed and that propagation still has to look at (a stack). */
  pendingLines: Int32Array;
  pendingLength: number;
  /** Line id to 1 while it sits in `pendingLines`. */
  isPending: Uint8Array;
  nodeCount: number;
  nodeLimit: number;
  limit: number;
  solutions: Solution[];
  isAborted: boolean;
}

/**
 * Counts the solutions of a board, up to `limit`, with a depth-first search that propagates
 * line saturation (in cells, including popping pieces too big for a line's need) to a fixpoint
 * at every node. Deterministic: the same input always gives
 * the same solutions in the same order. See PLAN.md §3.6 "Complete solver".
 *
 * @param limit Stop as soon as this many solutions are found (default 2; `Infinity` counts all).
 * @returns `exhausted: false` when `nodeLimit` was hit; then `count` is only a lower bound.
 * @throws RangeError if `startMarks` does not have one mark per piece.
 */
export function countSolutions(
  board: Board,
  limit: number = DEFAULT_LIMIT,
  options: CountSolutionsOptions = {},
): CountSolutionsResult {
  const { nodeLimit = DEFAULT_NODE_LIMIT, startMarks } = options;
  if (startMarks !== undefined && startMarks.length !== board.puzzle.pieces.length) {
    throw new RangeError('countSolutions: startMarks needs one mark per piece');
  }

  const state = createState(board, limit, nodeLimit);
  if (startMarks !== undefined) {
    applyStartMarks(state, startMarks);
  }
  enqueueAllLines(state);
  if (limit > 0) {
    search(state);
  }

  return {
    count: state.solutions.length,
    solutions: state.solutions,
    exhausted: !state.isAborted,
  };
}

function createState(board: Board, limit: number, nodeLimit: number): SearchState {
  const pieceCount = board.puzzle.pieces.length;
  const lineCount = board.lines.length;
  const { rowTargets, colTargets, pieces } = board.puzzle;
  return {
    board,
    marks: new Uint8Array(pieceCount).fill(Mark.UNKNOWN),
    widths: Int32Array.from(pieces, (piece) => piece.width),
    heights: Int32Array.from(pieces, (piece) => piece.height),
    keptCells: new Int32Array(lineCount),
    unknownCells: Int32Array.from(board.lineWeights, (weights) =>
      weights.reduce((sum, weight) => sum + weight, 0),
    ),
    targets: Int32Array.from([...rowTargets, ...colTargets]),
    trail: new Int32Array(pieceCount),
    trailLength: 0,
    pendingLines: new Int32Array(lineCount),
    pendingLength: 0,
    isPending: new Uint8Array(lineCount),
    nodeCount: 0,
    nodeLimit,
    limit,
    solutions: [],
    isAborted: false,
  };
}

function applyStartMarks(state: SearchState, startMarks: Marks): void {
  for (const [pieceId, mark] of startMarks.entries()) {
    if (mark !== Mark.UNKNOWN) {
      assignPiece(state, pieceId, mark);
    }
  }
}

/** Cells a line still needs from its unknown pieces. */
function needOf(state: SearchState, lineId: number): number {
  return state.targets[lineId]! - state.keptCells[lineId]!;
}

/** Cells a piece covers in one of its lines: its width in a row, its height in a column. */
function weightOf(state: SearchState, pieceId: number, lineId: number): number {
  return lineId < state.board.puzzle.size ? state.widths[pieceId]! : state.heights[pieceId]!;
}

/** Sets an `UNKNOWN` piece to `KEPT` or `REMOVED`, updates its lines and queues them. */
function assignPiece(state: SearchState, pieceId: number, mark: Mark): void {
  state.marks[pieceId] = mark;
  state.trail[state.trailLength++] = pieceId;
  for (const lineId of state.board.pieceLines[pieceId]!) {
    const weight = weightOf(state, pieceId, lineId);
    state.unknownCells[lineId]! -= weight;
    if (mark === Mark.KEPT) {
      state.keptCells[lineId]! += weight;
    }
    enqueueLine(state, lineId);
  }
}

/** Reverses `assignPiece` for the newest assignments until the trail has `length` entries. */
function undoTo(state: SearchState, length: number): void {
  while (state.trailLength > length) {
    const pieceId = state.trail[--state.trailLength]!;
    const wasKept = state.marks[pieceId] === Mark.KEPT;
    state.marks[pieceId] = Mark.UNKNOWN;
    for (const lineId of state.board.pieceLines[pieceId]!) {
      const weight = weightOf(state, pieceId, lineId);
      state.unknownCells[lineId]! += weight;
      if (wasKept) {
        state.keptCells[lineId]! -= weight;
      }
    }
  }
}

function enqueueLine(state: SearchState, lineId: number): void {
  if (state.isPending[lineId] === 0) {
    state.isPending[lineId] = 1;
    state.pendingLines[state.pendingLength++] = lineId;
  }
}

function enqueueAllLines(state: SearchState): void {
  for (let lineId = 0; lineId < state.board.lines.length; lineId++) {
    enqueueLine(state, lineId);
  }
}

function clearPendingLines(state: SearchState): void {
  while (state.pendingLength > 0) {
    state.isPending[state.pendingLines[--state.pendingLength]!] = 0;
  }
}

/**
 * Applies saturation until nothing changes: a line that needs no more cells removes all its
 * unknowns, a line that needs every cell its unknowns cover keeps them, and an unknown piece
 * that covers more of a line than the line still needs is removed. A changed line is queued
 * again, so each rule runs on fresh counters.
 *
 * @returns false when some line became inconsistent (`need < 0` or `need > cap`).
 */
function propagate(state: SearchState): boolean {
  while (state.pendingLength > 0) {
    const lineId = state.pendingLines[--state.pendingLength]!;
    state.isPending[lineId] = 0;
    const need = needOf(state, lineId);
    const cap = state.unknownCells[lineId]!;
    if (need < 0 || need > cap) {
      clearPendingLines(state);
      return false;
    }
    if (cap === 0) {
      continue;
    }
    if (need === 0) {
      assignUnknownPieces(state, lineId, Mark.REMOVED, 0);
    } else if (need === cap) {
      assignUnknownPieces(state, lineId, Mark.KEPT, 0);
    } else {
      assignUnknownPieces(state, lineId, Mark.REMOVED, need + 1);
    }
  }
  return true;
}

/** Assigns `mark` to every unknown piece of the line whose weight in it is at least `minWeight`. */
function assignUnknownPieces(
  state: SearchState,
  lineId: number,
  mark: Mark,
  minWeight: number,
): void {
  for (const pieceId of state.board.linePieces[lineId]!) {
    if (state.marks[pieceId] === Mark.UNKNOWN && weightOf(state, pieceId, lineId) >= minWeight) {
      assignPiece(state, pieceId, mark);
    }
  }
}

/**
 * The most constrained line with unknowns: smallest `min(need, cap - need)` in cells, ties to
 * the lowest line id. Returns `NO_LINE` when no line has unknowns.
 */
function pickBranchLine(state: SearchState): number {
  let bestLineId = NO_LINE;
  let bestSlack = Infinity;
  for (let lineId = 0; lineId < state.board.lines.length; lineId++) {
    const cap = state.unknownCells[lineId]!;
    if (cap === 0) {
      continue;
    }
    const need = needOf(state, lineId);
    const slack = Math.min(need, cap - need);
    if (slack < bestSlack) {
      bestSlack = slack;
      bestLineId = lineId;
    }
  }
  return bestLineId;
}

/** Lowest-id unknown piece of a line that is known to have unknowns. */
function firstUnknownPiece(state: SearchState, lineId: number): number {
  return state.board.linePieces[lineId]!.find((pieceId) => state.marks[pieceId] === Mark.UNKNOWN)!;
}

function recordSolution(state: SearchState): void {
  state.solutions.push(Array.from(state.marks, (mark) => mark === Mark.KEPT));
}

/** One search node: propagate, then record a solution or branch on one piece. */
function search(state: SearchState): void {
  state.nodeCount++;
  if (state.nodeCount > state.nodeLimit) {
    state.isAborted = true;
    clearPendingLines(state);
    return;
  }

  const trailStart = state.trailLength;
  if (propagate(state)) {
    branchOrRecord(state);
  }
  undoTo(state, trailStart);
}

/** After propagation: every line is settled (a solution), or try `REMOVED` then `KEPT`. */
function branchOrRecord(state: SearchState): void {
  const lineId = pickBranchLine(state);
  if (lineId === NO_LINE) {
    recordSolution(state);
    return;
  }
  const pieceId = firstUnknownPiece(state, lineId);
  for (const mark of [Mark.REMOVED, Mark.KEPT]) {
    if (state.isAborted || state.solutions.length >= state.limit) {
      return;
    }
    const trailStart = state.trailLength;
    assignPiece(state, pieceId, mark);
    search(state);
    undoTo(state, trailStart);
  }
}
