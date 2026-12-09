import { onScopeDispose, ref } from 'vue';
import type { Ref } from 'vue';

/** How often a visible tab re-checks the date, so a tab left open overnight rolls over. */
export const TODAY_RECHECK_MS = 60_000;

const YEAR_DIGITS = 4;
const PART_DIGITS = 2;

/**
 * The local calendar date of a moment as `YYYY-MM-DD`.
 * Built from local components, never `toISOString()`, which is UTC (PLAN §7.3).
 */
export function localDateOf(moment: Date): string {
  const year = String(moment.getFullYear()).padStart(YEAR_DIGITS, '0');
  const month = String(moment.getMonth() + 1).padStart(PART_DIGITS, '0');
  const day = String(moment.getDate()).padStart(PART_DIGITS, '0');
  return `${year}-${month}-${day}`;
}

/**
 * The player's local date now.
 * OPEN-QUESTION Q6: local date is the default; a UTC "today" is the alternative.
 */
export function todayLocal(): string {
  return localDateOf(new Date());
}

/**
 * A reactive "today": re-read when the tab becomes visible and every minute while it is visible.
 * Call from a component's setup or a store; it cleans up with the calling scope.
 */
export function useToday(): Ref<string> {
  const today = ref(todayLocal());

  function refreshIfVisible(): void {
    if (document.visibilityState === 'visible') {
      today.value = todayLocal();
    }
  }

  const interval = setInterval(refreshIfVisible, TODAY_RECHECK_MS);
  document.addEventListener('visibilitychange', refreshIfVisible);
  onScopeDispose(() => {
    clearInterval(interval);
    document.removeEventListener('visibilitychange', refreshIfVisible);
  });
  return today;
}
