import { defineStore } from 'pinia';
import { ref } from 'vue';

/** The outcome of one daily puzzle (PLAN §6.7). */
export interface DailyResult {
  solved: boolean;
  timeMs: number;
  hintsUsed: number;
  checksUsed: number;
  /** True when it was solved on the day itself (counts for the streak). */
  completedOnDay: boolean;
  number: number;
}

export const useDailyStore = defineStore('daily', () => {
  /** Results keyed by local date, `YYYY-MM-DD`. */
  const results = ref<Record<string, DailyResult>>({});

  // Getters (`currentStreak`, `maxStreak`, `todayResult`) and persistence arrive with the daily story.
  return { results };
});
