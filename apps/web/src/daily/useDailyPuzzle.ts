import { computed, ref, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { buildBoard } from '@game/engine';

import { useDailyStore } from '../stores/dailyStore';
import { useGameStore } from '../stores/gameStore';
import { fetchDaily } from './dailyRepository';
import { resolveDailyRoute } from './dailyRoute';
import { todayLocal } from './localDate';

/** Where loading a daily stands. `idle` means the route is not a daily. */
export type DailyPuzzleStatus = 'idle' | 'loading' | 'ready' | 'unavailable';

/** What {@link useDailyPuzzle} returns. */
export interface UseDailyPuzzle {
  status: Ref<DailyPuzzleStatus>;
  /** The date being played, once the route is resolved. */
  date: Ref<string | null>;
  isToday: ComputedRef<boolean>;
}

/**
 * Loads the daily puzzle for the current `#/daily` or `#/daily/:date` route into the game store
 * (PLAN §7.3) and records the result when it is won. The solution comes from the file, so there
 * is no worker analysis. Dailies are never generated in the browser. Call from the play view.
 */
export function useDailyPuzzle(): UseDailyPuzzle {
  const route = useRoute();
  const router = useRouter();
  const game = useGameStore();
  const daily = useDailyStore();

  const status = ref<DailyPuzzleStatus>('idle');
  const date = ref<string | null>(null);
  const isToday = computed(() => date.value === daily.today);
  /** Counts route changes, so a slow answer for a route the player has left is dropped. */
  let openCount = 0;

  function isDailyRoute(): boolean {
    return route.name === 'daily' || route.name === 'dailyDate';
  }

  async function open(): Promise<void> {
    openCount += 1;
    const thisOpen = openCount;
    if (!isDailyRoute()) {
      status.value = 'idle';
      date.value = null;
      return;
    }
    status.value = 'loading';
    const dateParam: unknown = route.params.date;
    if (dateParam !== undefined && daily.manifest === null) {
      await daily.loadManifest();
    }
    const target = resolveDailyRoute(dateParam, todayLocal(), daily.manifest?.first ?? null);
    if (thisOpen !== openCount) {
      return;
    }
    if (target.kind === 'redirect') {
      await router.replace('/daily');
      return;
    }
    date.value = target.date;
    const loaded = await fetchDaily(target.date);
    if (thisOpen !== openCount) {
      return;
    }
    if (!loaded.ok) {
      status.value = 'unavailable';
      return;
    }
    const { puzzle, solution } = loaded.value;
    game.load(
      { kind: 'daily', date: target.date },
      buildBoard(puzzle),
      solution === undefined ? {} : { solution },
    );
    status.value = 'ready';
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

  watch(() => route.fullPath, open, { immediate: true });
  watch([() => game.completedAt, () => game.puzzleKey, status], recordFinishedDaily);

  return { status, date, isToday };
}
