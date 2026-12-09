import {
  Mark,
  applyBatch,
  emptyHistory,
  findMistakes,
  isSolved,
  neighbourPiece,
  nextStep,
  pushBatch,
  redo,
  undo,
} from '@game/engine';
import type {
  Board,
  Cell,
  History,
  Marks,
  MoveBatch,
  NeighbourDirection,
  Solution,
  Step,
} from '@game/engine';

import { SOLVE_TECHNIQUES } from '../commands/solve.js';
import { linesText, techniqueShortName } from '../report.js';

const MAX_HINT_DECISIONS = 4;

/** Everything the player can do in `balloons play`. */
export type PlayAction =
  | { kind: 'move'; direction: NeighbourDirection }
  | { kind: 'toggleRemove' }
  | { kind: 'toggleMark' }
  | { kind: 'undo' }
  | { kind: 'redo' }
  | { kind: 'hint' }
  | { kind: 'check' }
  | { kind: 'quit' };

/** The state of one game of `balloons play`; plain data, changed only by `reducePlay`. */
export interface PlayState {
  board: Board;
  marks: Marks;
  history: History;
  /** The cell under the cursor, 0-based. */
  cursor: Cell;
  /** The unique solution, or `null` when it is not known (a puzzle without one). */
  solution: Solution | null;
  /** The hint or check result shown in the footer; empty when there is nothing to say. */
  message: string;
  /** Line ids the current hint talks about, marked on the board. */
  hintLines: readonly number[];
  status: 'playing' | 'solved' | 'quit';
}

/** A fresh game: nothing decided, cursor in the top-left cell. */
export function createPlayState(board: Board, solution: Solution | null): PlayState {
  return {
    board,
    marks: board.puzzle.pieces.map(() => Mark.UNKNOWN),
    history: emptyHistory(),
    cursor: { row: 0, col: 0 },
    solution,
    message: '',
    hintLines: [],
    status: 'playing',
  };
}

/** Applies one action. Pure: returns a new state and leaves `state` alone. */
export function reducePlay(state: PlayState, action: PlayAction): PlayState {
  switch (action.kind) {
    case 'move':
      return moveCursor(state, action.direction);
    case 'toggleRemove':
      return toggleMark(state, Mark.REMOVED);
    case 'toggleMark':
      return toggleMark(state, Mark.KEPT);
    case 'undo':
      return stepHistory(state, undo, 'Nothing to undo.');
    case 'redo':
      return stepHistory(state, redo, 'Nothing to redo.');
    case 'hint':
      return showHint(state);
    case 'check':
      return showCheck(state);
    case 'quit':
      return { ...state, status: 'quit' };
  }
}

/** The piece under the cursor. */
export function cursorPiece(state: PlayState): number {
  const pieceId =
    state.board.cellPiece[state.cursor.row * state.board.puzzle.size + state.cursor.col];
  if (pieceId === undefined) {
    throw new RangeError('cursorPiece: the cursor is outside the board');
  }
  return pieceId;
}

function moveCursor(state: PlayState, direction: NeighbourDirection): PlayState {
  const neighbour = neighbourPiece(state.board, state.cursor, direction);
  return { ...quiet(state), cursor: neighbour === null ? state.cursor : neighbour.cell };
}

/** Pressing the key for the mark a piece already has clears it; any other state gets the mark (PLAN §6.4). */
function toggleMark(state: PlayState, mark: Mark): PlayState {
  const piece = cursorPiece(state);
  const from = state.marks[piece] ?? Mark.UNKNOWN;
  const to = from === mark ? Mark.UNKNOWN : mark;
  return applyUserBatch(state, [{ piece, from, to }]);
}

function applyUserBatch(state: PlayState, batch: MoveBatch): PlayState {
  return finishChange(state, applyBatch(state.marks, batch), pushBatch(state.history, batch));
}

function stepHistory(
  state: PlayState,
  step: (marks: Marks, history: History) => { marks: Marks; history: History } | null,
  emptyMessage: string,
): PlayState {
  const stepped = step(state.marks, state.history);
  if (stepped === null) {
    return { ...quiet(state), message: emptyMessage };
  }
  return finishChange(state, stepped.marks, stepped.history);
}

/** Stores new marks and history, and turns the game into `solved` when every line is exact. */
function finishChange(state: PlayState, marks: Marks, history: History): PlayState {
  const status = isSolved(state.board, marks) ? 'solved' : 'playing';
  return { ...quiet(state), marks, history, status };
}

/** The state without the hint or check text, which no longer describes the board. */
function quiet(state: PlayState): PlayState {
  return { ...state, message: '', hintLines: [] };
}

function showCheck(state: PlayState): PlayState {
  const { solution } = state;
  if (solution === null) {
    return {
      ...quiet(state),
      message: 'Check needs the solution, and this puzzle has no unique one.',
    };
  }
  const mistakeCount = findMistakes(state.board, state.marks, solution).length;
  const message =
    mistakeCount === 0
      ? 'No mistakes so far.'
      : `${String(mistakeCount)} ${mistakeCount === 1 ? 'piece is' : 'pieces are'} marked wrongly.`;
  return { ...quiet(state), message };
}

/** PLAN §3.9: a mistake comes before any logic, because logic built on a wrong state misleads. */
function showHint(state: PlayState): PlayState {
  const { board, marks, solution } = state;
  if (solution !== null && findMistakes(board, marks, solution).length > 0) {
    return { ...quiet(state), message: 'Hint: there is a mistake. Press c to check.' };
  }
  const step = nextStep(board, marks, { enabled: SOLVE_TECHNIQUES });
  if (step === null) {
    return { ...quiet(state), message: 'Hint: no technique applies from here.' };
  }
  return { ...quiet(state), message: hintText(step, board), hintLines: step.lines };
}

/** `Hint: pair-overlap on rows 2,3: keep (1,3); pop (2,3)`, with 1-based (row,col) piece positions. */
function hintText(step: Step, board: Board): string {
  const shown = step.decisions.slice(0, MAX_HINT_DECISIONS);
  const hiddenCount = step.decisions.length - shown.length;
  const more = hiddenCount > 0 ? ` (+${String(hiddenCount)} more)` : '';
  const technique = techniqueShortName(step.technique);
  const lines = linesText(step.lines, board);
  const decisions = shown.map((decision) => decisionText(decision, board)).join('; ');
  return `Hint: ${technique} on ${lines}: ${decisions}${more}`;
}

function decisionText(decision: Step['decisions'][number], board: Board): string {
  const piece = board.puzzle.pieces[decision.piece];
  const word = decision.value === Mark.KEPT ? 'keep' : 'pop';
  if (piece === undefined) {
    throw new RangeError(`hint: piece ${String(decision.piece)} is not on the board`);
  }
  return `${word} (${String(piece.row + 1)},${String(piece.col + 1)})`;
}
