import { computed } from 'vue';
import type { ComputedRef } from 'vue';

import { formatElapsed } from './useGameTimer';
import { useDailyStore } from '../stores/dailyStore';
import { useGameStore } from '../stores/gameStore';

/** What {@link useSolvedSummary} returns. */
export interface SolvedSummary {
  /** The date of the daily being played, or `null` for a code puzzle. */
  dailyDate: ComputedRef<string | null>;
  /** Today's daily is the page behind the win sheet, so there is nowhere else to go for it. */
  isTodaysDaily: ComputedRef<boolean>;
  /** The solve time, `m:ss`. */
  timeText: ComputedRef<string>;
  /** "{n}-day streak" for dailies, `null` otherwise. */
  streakText: ComputedRef<string | null>;
}

/** The facts of a finished puzzle that the win sheet and the solved bar both show. */
export function useSolvedSummary(): SolvedSummary {
  const game = useGameStore();
  const daily = useDailyStore();

  const dailyDate = computed(() => (game.source?.kind === 'daily' ? game.source.date : null));
  const isTodaysDaily = computed(() => dailyDate.value === daily.today);
  const timeText = computed(() => formatElapsed(game.elapsedMs));
  const streakText = computed(() =>
    dailyDate.value === null ? null : `${daily.currentStreak}-day streak`,
  );

  return { dailyDate, isTodaysDaily, timeText, streakText };
}
