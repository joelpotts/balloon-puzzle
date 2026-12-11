import { computed, onScopeDispose, ref, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { buildBoard, decodeCode } from '@game/engine';
import type { Board } from '@game/engine';

import { OVERLAY_DELAY_MS } from '../composables/useStartPuzzle';
import { useEngineWorker } from '../engine/useEngineWorker';
import { useDailyStore } from '../stores/dailyStore';
import { useGameStore } from '../stores/gameStore';
import type { KnownAnalysis } from '../stores/gameStore';
import { generateDaily } from './dailyPuzzles';
import { resolveDailyRoute } from './dailyRoute';
import { findSavedDailyBoard } from './savedDaily';
import { todayLocal } from './localDate';

/**
 * Where loading a daily stands. `idle` means the route is not a daily; `notStarted` means the
 * player's clock is before the first daily; `unavailable` means generation failed or was cancelled.
 */
export type DailyPuzzleStatus = 'idle' | 'loading' | 'ready' | 'unavailable' | 'notStarted';

/**
 * Why a daily could not be made: the worker took too long, the player cancelled, or anything
 * else went wrong.
 */
export type DailyFailureReason = 'TIMEOUT' | 'CANCELLED' | 'ERROR';

/** The reason for a rejected generation, read from the worker error's `code`. */
function failureReasonOf(error: unknown): DailyFailureReason {
  const code = (error as { code?: unknown } | null)?.code;
  return code === 'TIMEOUT' || code === 'CANCELLED' ? code : 'ERROR';
}

/** What {@link useDailyPuzzle} returns. */
export interface UseDailyPuzzle {
  status: Ref<DailyPuzzleStatus>;
  /** The date being played, once the route is resolved. */
  date: Ref<string | null>;
  isToday: ComputedRef<boolean>;
  /** Why the status is `unavailable`; `null` in every other status. */
  failure: Ref<DailyFailureReason | null>;
  /** True when generating takes long enough to show the "Creating puzzle…" overlay. */
  isOverlayVisible: Ref<boolean>;
  /** Tries again after `unavailable`. */
  retry: () => void;
  /** Stops a running generation; the status becomes `unavailable`. */
  cancel: () => void;
}

/** A puzzle's board plus what the game store needs to skip its own analysis. */
interface MadeDaily {
  board: Board;
  known: KnownAnalysis;
}

/**
 * Loads the daily for the current `#/` or `#/daily/:date` route into the game store and records
 * the result when it is won (PLAN §7). A daily the player already started resumes from its save,
 * with no generation. Otherwise it is generated in the worker and kept for the session. Call
 * from the play view.
 */
export function useDailyPuzzle(): UseDailyPuzzle {
  const route = useRoute();
  const router = useRouter();
  const game = useGameStore();
  const daily = useDailyStore();

  const status = ref<DailyPuzzleStatus>('idle');
  const date = ref<string | null>(null);
  const isToday = computed(() => date.value === daily.today);
  const failure = ref<DailyFailureReason | null>(null);
  const isOverlayVisible = ref(false);
  /** Counts route changes, so a slow answer for a route the player has left is dropped. */
  let openCount = 0;
  let overlayTimer: ReturnType<typeof setTimeout> | null = null;

  function isDailyRoute(): boolean {
    return route.name === 'home' || route.name === 'dailyDate';
  }

  function stopOverlayTimer(): void {
    if (overlayTimer !== null) {
      clearTimeout(overlayTimer);
      overlayTimer = null;
    }
    isOverlayVisible.value = false;
  }

  function startOverlayTimer(): void {
    stopOverlayTimer();
    overlayTimer = setTimeout(() => {
      isOverlayVisible.value = true;
    }, OVERLAY_DELAY_MS);
  }

  /** The generated daily as a board and its known solution, or `null` if it cannot be read. */
  async function makeDaily(dateToMake: string): Promise<MadeDaily | null> {
    const { code, solution, grade } = await generateDaily(dateToMake);
    const decoded = decodeCode(code);
    return decoded.ok ? { board: buildBoard(decoded.value), known: { solution, grade } } : null;
  }

  function leaveDaily(): void {
    if (status.value === 'loading') {
      useEngineWorker().cancel();
    }
    stopOverlayTimer();
    status.value = 'idle';
    date.value = null;
  }

  async function open(): Promise<void> {
    openCount += 1;
    failure.value = null;
    const thisOpen = openCount;
    if (!isDailyRoute()) {
      leaveDaily();
      return;
    }
    const target = resolveDailyRoute(route.params.date, todayLocal());
    if (target.kind === 'redirect') {
      status.value = 'loading';
      await router.replace('/');
      return;
    }
    if (target.kind === 'notStarted') {
      stopOverlayTimer();
      status.value = 'notStarted';
      date.value = null;
      return;
    }
    date.value = target.date;
    const saved = findSavedDailyBoard(target.date);
    if (saved !== null) {
      stopOverlayTimer();
      game.load({ kind: 'daily', date: target.date }, saved);
      status.value = 'ready';
      return;
    }
    status.value = 'loading';
    startOverlayTimer();
    let made: MadeDaily | null = null;
    let failedWith: DailyFailureReason = 'ERROR';
    try {
      made = await makeDaily(target.date);
    } catch (error) {
      // Cancelled, timed out or the generator failed: the player gets Try again and free play.
      failedWith = failureReasonOf(error);
    }
    if (thisOpen !== openCount) {
      return;
    }
    stopOverlayTimer();
    if (made === null) {
      failure.value = failedWith;
      status.value = 'unavailable';
      return;
    }
    game.load({ kind: 'daily', date: target.date }, made.board, { known: made.known });
    status.value = 'ready';
  }

  function cancel(): void {
    useEngineWorker().cancel();
  }

  /** Records a daily that is won, including one restored from a finished save. */
  function recordFinishedDaily(): void {
    const { source, completedAt } = game;
    if (status.value !== 'ready' || source?.kind !== 'daily' || completedAt === null) {
      return;
    }
    daily.recordWin({
      date: source.date,
      completedAt,
      timeMs: game.elapsedMs,
      hintsUsed: game.hintsUsed,
      checksUsed: game.checksUsed,
    });
  }

  /**
   * A tab left open overnight moves on to the new day (PLAN §7.3), unless the player is in the
   * middle of the old one: then the next visit to `#/` shows the new daily.
   */
  function rollOverIfIdle(): void {
    const isOldDay = route.name === 'home' && date.value !== daily.today;
    if (isOldDay && status.value !== 'loading' && !game.canReset) {
      void open();
    }
  }

  watch(() => route.fullPath, open, { immediate: true });
  watch(() => daily.today, rollOverIfIdle);
  watch([() => game.completedAt, () => game.puzzleKey, status], recordFinishedDaily);
  onScopeDispose(leaveDaily);

  return { status, date, isToday, failure, isOverlayVisible, retry: () => void open(), cancel };
}
