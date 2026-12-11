import {
  applyBatch,
  emptyHistory,
  encodeCode,
  evaluate,
  findMistakes,
  Mark,
  pushBatch,
  redo as redoHistory,
  resetBatch,
  undo as undoHistory,
} from '@game/engine';
import type { Board, Grade, History, Marks, MoveBatch, Solution, Step } from '@game/engine';
import { defineStore } from 'pinia';
import { computed, ref, shallowRef } from 'vue';

import type { PieceAction } from '../components/board/pieceAction';
import { useEngineWorker } from '../engine/useEngineWorker';
import {
  decodeLineTicks,
  decodeMarks,
  encodeMarks,
  isGameSave,
  isHistoryConsistent,
} from '../persistence/gameSave';
import type { GameSave } from '../persistence/gameSave';
import { gameKey, load as loadStored, saveGame } from '../persistence/storage';
import { nextMark } from './markTransitions';
import { useSettingsStore } from './settingsStore';
import type { InputMode } from './settingsStore';
import { startStroke, strokeStep } from './strokeStep';
import type { Stroke } from './strokeStep';

/** Where the current puzzle came from. */
export type GameSource = { kind: 'daily'; date: string } | { kind: 'code'; code: string };

/** How long after the last change the game is written to storage (PLAN §6.7). */
export const SAVE_DEBOUNCE_MS = 300;

/** `daily-YYYY-MM-DD` or the share code (PLAN §6.7). */
export function puzzleKeyOf(source: GameSource): string {
  return source.kind === 'daily' ? `daily-${source.date}` : source.code;
}

/**
 * What the worker found out about the loaded puzzle (PLAN §6.6).
 * - `idle`: nothing to analyse (the source supplies its own solution)
 * - `pending`: the worker is still counting solutions
 * - `unique`: exactly one solution; Check and Hint may use it
 * - `multiple`: several solutions; any valid answer wins, Check and Hint stay off
 * - `none`: no solution at all
 * - `unverified`: the search hit its limit or the worker failed; treated like `multiple`
 */
export type AnalysisStatus = 'idle' | 'pending' | 'unique' | 'multiple' | 'none' | 'unverified';

/** The outcome of analysing the loaded puzzle. `grade` is set only for `unique`. */
export interface Analysis {
  status: AnalysisStatus;
  grade: Grade | null;
}

/** What is already known about a puzzle the app just generated, so `load` can skip `analyse`. */
export interface KnownAnalysis {
  /** The solution as a '0'/'1' string ('1' = kept), as the worker returns it. */
  solution: string;
  grade: Grade;
}

/** Options for {@link useGameStore}'s `load`. */
export interface LoadOptions {
  known?: KnownAnalysis;
  /** A solution the puzzle's source supplies, so no analysis is needed. */
  solution?: Solution;
}

const NO_ANALYSIS: Analysis = { status: 'idle', grade: null };

/** A worker '0'/'1' solution string as a `Solution` ('1' = kept). */
function solutionFromString(text: string): Solution {
  return [...text].map((digit) => digit === '1');
}

/** How a game store instance behaves; see {@link defineGameStore}. */
export interface GameStoreOptions {
  /** False keeps the instance in memory only: no saves, no games index, no analysis. */
  persist: boolean;
  /** Fixes how `act` reads a click; by default it follows the player's setting. */
  inputMode?: InputMode;
}

/**
 * Defines a game store. The play screen's store persists to `bp:v1:game:*`; the tutorial's is a
 * second instance that never touches storage, so it cannot overwrite a saved game (PLAN §6.2).
 */
function defineGameStore(id: string, options: GameStoreOptions) {
  return defineStore(id, () => setUpGameStore(options));
}

function setUpGameStore({ persist, inputMode }: GameStoreOptions) {
  const { settings } = useSettingsStore();

  const source = ref<GameSource | null>(null);
  const board = shallowRef<Board | null>(null);
  const marks = ref<Marks>([]);
  const history = shallowRef<History>(emptyHistory());
  /** Line ids the player ticked by hand (clue progress off), sorted. Not part of the history. */
  const lineTicks = ref<number[]>([]);
  /** Set once the worker has proven the puzzle unique; BP-29's Check and Hint need it. */
  const solution = shallowRef<Solution | null>(null);
  const analysis = shallowRef<Analysis>(NO_ANALYSIS);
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
  /** Pieces marked against the known solution; empty while the solution is unknown. */
  const mistakes = computed(() =>
    board.value === null || solution.value === null
      ? []
      : findMistakes(board.value, marks.value, solution.value),
  );
  /** True once the puzzle is won: the board ignores further actions. */
  const locked = computed(() => completedAt.value !== null);
  const canUndo = computed(() => !locked.value && history.value.past.length > 0);
  const canRedo = computed(() => !locked.value && history.value.future.length > 0);
  const canReset = computed(
    () =>
      !locked.value &&
      (marks.value.some((mark) => mark !== Mark.UNKNOWN) || lineTicks.value.length > 0),
  );

  let saveTimer: ReturnType<typeof setTimeout> | null = null;
  let hasUnsavedChanges = false;
  let areLeaveListenersAdded = false;
  /** A fresh puzzle's analysis, waiting for the play screen to load that code. */
  let handedOff: { code: string; known: KnownAnalysis } | null = null;
  /** Counts loads, so the answer for a puzzle that was replaced meanwhile is dropped. */
  let loadCount = 0;
  /** The drag-paint stroke in progress, if any. Its marks are applied already; its history is not. */
  let stroke: Stroke | null = null;

  /** A daily's save carries its share code (PLAN §6.7); other saves are keyed by theirs. */
  function dailyCodeEntry(): { code?: string } {
    return source.value?.kind === 'daily' && board.value !== null
      ? { code: encodeCode(board.value.puzzle) }
      : {};
  }

  function buildSave(): GameSave {
    return {
      marks: encodeMarks(marks.value),
      history: history.value,
      elapsedMs: elapsedMs.value,
      hintsUsed: hintsUsed.value,
      checksUsed: checksUsed.value,
      ...(lineTicks.value.length === 0 ? {} : { lineTicks: lineTicks.value }),
      ...(completedAt.value === null ? {} : { completedAt: completedAt.value }),
      savedAt: Date.now(),
      ...dailyCodeEntry(),
    };
  }

  /** Writes the game now, if anything changed since the last write. */
  function flushSave(): void {
    if (saveTimer !== null) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    const key = puzzleKey.value;
    // Mid-stroke the marks are ahead of the history; the stroke's end schedules the next save.
    if (!persist || !hasUnsavedChanges || key === null || stroke !== null) {
      return;
    }
    hasUnsavedChanges = false;
    saveGame(key, buildSave(), completedAt.value !== null);
  }

  function scheduleSave(): void {
    if (!persist) {
      return;
    }
    hasUnsavedChanges = true;
    if (saveTimer !== null) {
      clearTimeout(saveTimer);
    }
    saveTimer = setTimeout(flushSave, SAVE_DEBOUNCE_MS);
  }

  function addLeaveListeners(): void {
    if (!persist || areLeaveListenersAdded) {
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
    lineTicks.value = decodeLineTicks(stored.lineTicks, board.value?.lines.length ?? 0);
    completedAt.value = stored.completedAt ?? null;
  }

  /** Asks the worker about a code and stores the answer, unless another puzzle was loaded meanwhile. */
  async function analyseCode(code: string, forLoad: number): Promise<void> {
    let result: Analysis = { status: 'unverified', grade: null };
    let found: Solution | null = null;
    try {
      const value = await useEngineWorker().analyse(code);
      if (value.count === 1 && value.exhausted && value.solution !== undefined) {
        found = solutionFromString(value.solution);
        result = { status: 'unique', grade: value.grade ?? null };
      } else if (value.count >= 2) {
        result = { status: 'multiple', grade: null };
      } else if (value.exhausted) {
        result = { status: 'none', grade: null };
      }
    } catch {
      // Cancelled, timed out or no worker: the puzzle stays playable but unverified.
    }
    if (forLoad === loadCount) {
      solution.value = found;
      analysis.value = result;
    }
  }

  /** Remembers the analysis of a puzzle that was just generated; the next `load` of `code` uses it. */
  function handOffAnalysis(code: string, known: KnownAnalysis): void {
    handedOff = { code, known };
  }

  /** The known analysis for a source: passed in, or handed off for the same code (taken once). */
  function takeKnown(newSource: GameSource, options: LoadOptions): KnownAnalysis | null {
    const pending = handedOff;
    handedOff = null;
    if (options.known !== undefined) {
      return options.known;
    }
    const isSameCode = newSource.kind === 'code' && pending?.code === newSource.code;
    return isSameCode && pending !== null ? pending.known : null;
  }

  /** Starts a puzzle, restoring its saved game when there is a valid one. */
  function load(newSource: GameSource, newBoard: Board, options: LoadOptions = {}): void {
    flushSave();
    stroke = null;
    addLeaveListeners();
    source.value = newSource;
    board.value = newBoard;
    marks.value = newBoard.puzzle.pieces.map(() => Mark.UNKNOWN);
    history.value = emptyHistory();
    lineTicks.value = [];
    elapsedMs.value = 0;
    timerRunning.value = false;
    hintsUsed.value = 0;
    checksUsed.value = 0;
    completedAt.value = null;
    loadCount += 1;
    solution.value = null;
    const known = takeKnown(newSource, options);
    if (options.solution !== undefined) {
      solution.value = options.solution;
      analysis.value = NO_ANALYSIS;
    } else if (known !== null) {
      solution.value = solutionFromString(known.solution);
      analysis.value = { status: 'unique', grade: known.grade };
    } else if (persist) {
      // A code, or a daily resumed from its save: only the share code is known, not the solution.
      analysis.value = { status: 'pending', grade: null };
      void analyseCode(
        newSource.kind === 'code' ? newSource.code : encodeCode(newBoard.puzzle),
        loadCount,
      );
    } else {
      analysis.value = NO_ANALYSIS;
    }
    if (persist) {
      restoreSave(newBoard.puzzle.pieces.length, puzzleKeyOf(newSource));
    }
  }

  /** Applies one batch through the engine, records it, and detects the win. */
  function commit(batch: MoveBatch): void {
    if (board.value === null || batch.length === 0) {
      return;
    }
    marks.value = applyBatch(marks.value, batch);
    record(batch);
  }

  /** Records a batch whose marks are already applied: history, win check and save. */
  function record(batch: MoveBatch): void {
    const currentBoard = board.value;
    if (currentBoard === null || batch.length === 0) {
      return;
    }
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
    const to = nextMark(from, action, inputMode ?? settings.inputMode);
    commit([{ piece: pieceId, from, to }]);
  }

  /**
   * A drag-paint stroke begins on a piece (PLAN §6.4): its change `S → T` is applied at once and
   * painted onto each piece the stroke reaches that is still `S`. Marks update live; the history
   * gets the whole stroke as one batch when it ends.
   */
  function strokeBegin(pieceId: number, action: PieceAction): void {
    const from = marks.value[pieceId];
    if (locked.value || from === undefined) {
      return;
    }
    stroke = startStroke(from, nextMark(from, action, inputMode ?? settings.inputMode));
    strokeOver(pieceId);
  }

  /** The stroke reached another piece. */
  function strokeOver(pieceId: number): void {
    if (stroke === null) {
      return;
    }
    const result = strokeStep(marks.value, stroke, pieceId);
    stroke = result.stroke;
    marks.value = result.marks;
  }

  /** The stroke ended (pointer up or cancel): records what it painted as one undo step. */
  function strokeEnd(): MoveBatch {
    const moves = stroke?.moves ?? [];
    stroke = null;
    record(moves);
    return moves;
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

  /**
   * Ticks a line the player thinks is done, or unticks it again. Ticks are the player's own
   * notes, so they are not undoable and the engine never reads them. Ignored once solved.
   */
  function toggleLineTick(lineId: number): void {
    const lineCount = board.value?.lines.length ?? 0;
    if (locked.value || !Number.isInteger(lineId) || lineId < 0 || lineId >= lineCount) {
      return;
    }
    lineTicks.value = lineTicks.value.includes(lineId)
      ? lineTicks.value.filter((id) => id !== lineId)
      : [...lineTicks.value, lineId].sort((a, b) => a - b);
    scheduleSave();
  }

  /** Clears every mark as one undoable step, and every tick (ticks have no undo). */
  function reset(): void {
    if (locked.value) {
      return;
    }
    if (lineTicks.value.length > 0) {
      lineTicks.value = [];
      scheduleSave();
    }
    commit(resetBatch(marks.value));
  }

  /** Adds playing time (BP-29's timer); saved with the next write, and on leaving the page. */
  function addElapsed(ms: number): void {
    elapsedMs.value += ms;
    hasUnsavedChanges = true;
  }

  function setTimerRunning(isRunning: boolean): void {
    timerRunning.value = isRunning;
  }

  /** Counts a use of Check. */
  function recordCheck(): void {
    checksUsed.value += 1;
    scheduleSave();
  }

  /** Counts a hint request. */
  function recordHint(): void {
    hintsUsed.value += 1;
    scheduleSave();
  }

  /** Applies what a hint step decided as one undoable batch; pieces already so marked are skipped. */
  function applyDecisions(decisions: Step['decisions']): void {
    if (locked.value) {
      return;
    }
    commit(
      decisions.flatMap(({ piece, value }) => {
        const from = marks.value[piece];
        return from === undefined || from === value ? [] : [{ piece, from, to: value }];
      }),
    );
  }

  return {
    source,
    board,
    marks,
    history,
    lineTicks,
    solution,
    analysis,
    elapsedMs,
    timerRunning,
    hintsUsed,
    checksUsed,
    completedAt,
    puzzleKey,
    evaluation,
    mistakes,
    solved,
    locked,
    canUndo,
    canRedo,
    canReset,
    load,
    handOffAnalysis,
    act,
    clear,
    strokeBegin,
    strokeOver,
    strokeEnd,
    undo,
    redo,
    reset,
    toggleLineTick,
    addElapsed,
    setTimerRunning,
    recordCheck,
    recordHint,
    applyDecisions,
    flushSave,
  };
}

/** The store behind the play screen: saves to storage (PLAN §6.7). */
export const useGameStore = defineGameStore('game', { persist: true });

/**
 * A second, memory-only game for the help tutorial. It never reads or writes saved games or the
 * games index, and a click always means "remove" (primary) or "keep" (secondary).
 */
export const useTutorialGameStore = defineGameStore('tutorialGame', {
  persist: false,
  inputMode: 'tool',
});
