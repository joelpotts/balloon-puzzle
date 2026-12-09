import {
  applyBatch,
  countSolutions,
  emptyHistory,
  evaluate,
  Mark,
  pushBatch,
  redo as redoHistory,
  resetBatch,
  undo as undoHistory,
} from '@game/engine';
import type { Board, History, Marks, MoveBatch, Solution } from '@game/engine';
import { defineStore } from 'pinia';
import { computed, ref, shallowRef } from 'vue';

import type { PieceAction } from '../components/board/pieceAction';
import { decodeMarks, encodeMarks, isGameSave, isHistoryConsistent } from '../persistence/gameSave';
import type { GameSave } from '../persistence/gameSave';
import { gameKey, load as loadStored, saveGame } from '../persistence/storage';
import { nextMark } from './markTransitions';
import { useSettingsStore } from './settingsStore';

/** Where the current puzzle came from. */
export type GameSource = { kind: 'daily'; date: string } | { kind: 'code'; code: string };

/** How long after the last change the game is written to storage (PLAN §6.7). */
export const SAVE_DEBOUNCE_MS = 300;

/** Boards up to this many pieces get a solution on the main thread; BP-27 moves this to the worker. */
const MAX_PIECES_FOR_MAIN_THREAD_SOLVE = 60;
const MAIN_THREAD_NODE_LIMIT = 100_000;

/** `daily-YYYY-MM-DD` or the share code (PLAN §6.7). */
export function puzzleKeyOf(source: GameSource): string {
  return source.kind === 'daily' ? `daily-${source.date}` : source.code;
}

/** The solution of a small board if it is unique; otherwise `null`. */
function solveOnMainThread(board: Board): Solution | null {
  if (board.puzzle.pieces.length > MAX_PIECES_FOR_MAIN_THREAD_SOLVE) {
    return null;
  }
  const result = countSolutions(board, 2, { nodeLimit: MAIN_THREAD_NODE_LIMIT });
  return result.exhausted && result.count === 1 ? (result.solutions[0] ?? null) : null;
}

export const useGameStore = defineStore('game', () => {
  const { settings } = useSettingsStore();

  const source = ref<GameSource | null>(null);
  const board = shallowRef<Board | null>(null);
  const marks = ref<Marks>([]);
  const history = shallowRef<History>(emptyHistory());
  /** Absent when the board is large or not unique; BP-27 fills it from the worker. */
  const solution = shallowRef<Solution | null>(null);
  const elapsedMs = ref(0);
  const timerRunning = ref(false);
  const hintsUsed = ref(0);
  const checksUsed = ref(0);
  const completedAt = ref<number | null>(null);

  const puzzleKey = computed(() => (source.value === null ? null : puzzleKeyOf(source.value)));
  const evaluation = computed(() =>
    board.value === null ? null : evaluate(board.value, marks.value),
  );
  const solved = computed(() => evaluation.value?.solved ?? false);
  /** True once the puzzle is won: the board ignores further actions. */
  const locked = computed(() => completedAt.value !== null);
  const canUndo = computed(() => !locked.value && history.value.past.length > 0);
  const canRedo = computed(() => !locked.value && history.value.future.length > 0);
  const canReset = computed(
    () => !locked.value && marks.value.some((mark) => mark !== Mark.UNKNOWN),
  );

  let saveTimer: ReturnType<typeof setTimeout> | null = null;
  let hasUnsavedChanges = false;
  let areLeaveListenersAdded = false;

  function buildSave(): GameSave {
    return {
      marks: encodeMarks(marks.value),
      history: history.value,
      elapsedMs: elapsedMs.value,
      hintsUsed: hintsUsed.value,
      checksUsed: checksUsed.value,
      ...(completedAt.value === null ? {} : { completedAt: completedAt.value }),
      savedAt: Date.now(),
    };
  }

  /** Writes the game now, if anything changed since the last write. */
  function flushSave(): void {
    if (saveTimer !== null) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    const key = puzzleKey.value;
    if (!hasUnsavedChanges || key === null) {
      return;
    }
    hasUnsavedChanges = false;
    saveGame(key, buildSave(), completedAt.value !== null);
  }

  function scheduleSave(): void {
    hasUnsavedChanges = true;
    if (saveTimer !== null) {
      clearTimeout(saveTimer);
    }
    saveTimer = setTimeout(flushSave, SAVE_DEBOUNCE_MS);
  }

  function addLeaveListeners(): void {
    if (areLeaveListenersAdded) {
      return;
    }
    areLeaveListenersAdded = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flushSave();
      }
    });
    window.addEventListener('pagehide', flushSave);
  }

  function restoreSave(pieceCount: number, key: string): void {
    const stored = loadStored<GameSave | null>(gameKey(key), null, (value): value is GameSave =>
      isGameSave(value, pieceCount),
    );
    const storedMarks = stored === null ? null : decodeMarks(stored.marks, pieceCount);
    if (
      stored === null ||
      storedMarks === null ||
      !isHistoryConsistent(storedMarks, stored.history)
    ) {
      return;
    }
    marks.value = storedMarks;
    history.value = stored.history;
    elapsedMs.value = stored.elapsedMs;
    hintsUsed.value = stored.hintsUsed;
    checksUsed.value = stored.checksUsed;
    completedAt.value = stored.completedAt ?? null;
  }

  /** Starts a puzzle, restoring its saved game when there is a valid one. */
  function load(newSource: GameSource, newBoard: Board): void {
    flushSave();
    addLeaveListeners();
    source.value = newSource;
    board.value = newBoard;
    marks.value = newBoard.puzzle.pieces.map(() => Mark.UNKNOWN);
    history.value = emptyHistory();
    elapsedMs.value = 0;
    timerRunning.value = false;
    hintsUsed.value = 0;
    checksUsed.value = 0;
    completedAt.value = null;
    solution.value = solveOnMainThread(newBoard);
    restoreSave(newBoard.puzzle.pieces.length, puzzleKeyOf(newSource));
  }

  /** Applies one batch through the engine, records it, and detects the win. */
  function commit(batch: MoveBatch): void {
    const currentBoard = board.value;
    if (currentBoard === null || batch.length === 0) {
      return;
    }
    marks.value = applyBatch(marks.value, batch);
    history.value = pushBatch(history.value, batch);
    if (evaluate(currentBoard, marks.value).solved) {
      completedAt.value = Date.now();
      scheduleSave();
      flushSave();
      return;
    }
    scheduleSave();
  }

  /** The player acted on a piece (a click, tap or long-press). */
  function act(pieceId: number, action: PieceAction): void {
    const from = marks.value[pieceId];
    if (locked.value || from === undefined) {
      return;
    }
    const to = nextMark(from, action, settings.inputMode);
    commit([{ piece: pieceId, from, to }]);
  }

  /** The player cleared a piece back to UNKNOWN (Backspace/Delete); a no-op when it already is. */
  function clear(pieceId: number): void {
    const from = marks.value[pieceId];
    if (locked.value || from === undefined || from === Mark.UNKNOWN) {
      return;
    }
    commit([{ piece: pieceId, from, to: Mark.UNKNOWN }]);
  }

  function stepHistory(step: typeof undoHistory): void {
    if (locked.value) {
      return;
    }
    const result = step(marks.value, history.value);
    if (result === null) {
      return;
    }
    marks.value = result.marks;
    history.value = result.history;
    scheduleSave();
  }

  function undo(): void {
    stepHistory(undoHistory);
  }

  function redo(): void {
    stepHistory(redoHistory);
  }

  /** Clears every mark as one undoable step. */
  function reset(): void {
    if (locked.value) {
      return;
    }
    commit(resetBatch(marks.value));
  }

  return {
    source,
    board,
    marks,
    history,
    solution,
    elapsedMs,
    timerRunning,
    hintsUsed,
    checksUsed,
    completedAt,
    puzzleKey,
    evaluation,
    solved,
    locked,
    canUndo,
    canRedo,
    canReset,
    load,
    act,
    clear,
    undo,
    redo,
    reset,
    flushSave,
  };
});
