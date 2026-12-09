import { dailyNumber } from '@game/engine';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { fetchManifest } from '../daily/dailyRepository';
import type { DailyManifest } from '../daily/dailyRepository';
import { currentStreak, isDailyResults, maxStreak, solvedCount } from '../daily/dailyResults';
import type { DailyResult, DailyResults } from '../daily/dailyResults';
import { localDateOf, useToday } from '../daily/localDate';
import { DAILY_KEY, load, save } from '../persistence/storage';

/** What the play screen reports when a daily is won. */
export interface DailyWin {
  /** The puzzle's date, `YYYY-MM-DD`. */
  date: string;
  /** When the puzzle was solved (`Date.now()` at the win). */
  completedAt: number;
  timeMs: number;
  hintsUsed: number;
  checksUsed: number;
}

export const useDailyStore = defineStore('daily', () => {
  const results = ref<DailyResults>(load<DailyResults>(DAILY_KEY, {}, isDailyResults));
  /** `null` until the manifest has loaded, or when it could not be read. */
  const manifest = ref<DailyManifest | null>(null);
  const today = useToday();

  const todayResult = computed<DailyResult | null>(() => results.value[today.value] ?? null);
  const currentStreakDays = computed(() => currentStreak(results.value, today.value));
  const maxStreakDays = computed(() => maxStreak(results.value));
  const solvedTotal = computed(() => solvedCount(results.value));

  /** Reads the manifest; on failure it stays `null` and callers fall back to the file itself. */
  async function loadManifest(): Promise<void> {
    const loaded = await fetchManifest();
    manifest.value = loaded.ok ? loaded.value : null;
  }

  /**
   * Records the win of a daily. The first solved result stays: replaying or reloading a won
   * game never overwrites it. `completedOnDay` compares the local date of the win with the
   * puzzle's date, so an archive solve never counts for the streak.
   */
  function recordWin(win: DailyWin): void {
    if (results.value[win.date]?.solved === true) {
      return;
    }
    results.value = {
      ...results.value,
      [win.date]: {
        solved: true,
        timeMs: win.timeMs,
        hintsUsed: win.hintsUsed,
        checksUsed: win.checksUsed,
        completedOnDay: localDateOf(new Date(win.completedAt)) === win.date,
        number: dailyNumber(win.date),
      },
    };
    save(DAILY_KEY, results.value);
  }

  return {
    results,
    manifest,
    today,
    todayResult,
    currentStreak: currentStreakDays,
    maxStreak: maxStreakDays,
    solvedCount: solvedTotal,
    loadManifest,
    recordWin,
  };
});
