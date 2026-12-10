import { onScopeDispose, watch } from 'vue';

import { useGameStore } from '../stores/gameStore';

/** How often the timer adds up the time since the last tick. */
export const TIMER_TICK_MS = 250;

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;

/** "m:ss", or "h:mm:ss" from one hour on. */
export function formatElapsed(elapsedMs: number): string {
  const totalSeconds = Math.floor(Math.max(0, elapsedMs) / MS_PER_SECOND);
  const hours = Math.floor(totalSeconds / SECONDS_PER_HOUR);
  const minutes = Math.floor((totalSeconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  const seconds = String(totalSeconds % SECONDS_PER_MINUTE).padStart(2, '0');
  if (hours === 0) {
    return `${minutes}:${seconds}`;
  }
  return `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`;
}

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

/** The time in words for the timer's label, e.g. "4 minutes 32 seconds". */
export function formatElapsedWords(elapsedMs: number): string {
  const totalSeconds = Math.floor(Math.max(0, elapsedMs) / MS_PER_SECOND);
  const hours = Math.floor(totalSeconds / SECONDS_PER_HOUR);
  const minutes = Math.floor((totalSeconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  const parts: string[] = [];
  if (hours > 0) {
    parts.push(plural(hours, 'hour'));
  }
  if (minutes > 0) {
    parts.push(plural(minutes, 'minute'));
  }
  if (seconds > 0 || parts.length === 0) {
    parts.push(plural(seconds, 'second'));
  }
  return parts.join(' ');
}

/**
 * Counts the playing time of the loaded game (PLAN §6.7): only while the tab is visible and
 * the game is not solved. Adds `performance.now()` deltas to the store's `elapsedMs`, never
 * wall-clock differences, so a changed system clock or a sleeping laptop cannot add time.
 * The time is written with the game when the tab is hidden or the page is left. Call once from
 * the play view's setup; it cleans up with the calling scope.
 */
export function useGameTimer(): void {
  const game = useGameStore();
  /** When the running clock was last added up; `null` while the timer is stopped. */
  let lastMarkMs: number | null = null;

  function shouldCount(): boolean {
    return game.board !== null && !game.locked && document.visibilityState === 'visible';
  }

  /** Adds the time since the last mark and moves the mark to now. */
  function settle(): void {
    if (lastMarkMs === null) {
      return;
    }
    const now = performance.now();
    game.addElapsed(now - lastMarkMs);
    lastMarkMs = now;
  }

  /** Starts or stops the clock to match `shouldCount`, adding up the time first when stopping. */
  function sync(): void {
    if (shouldCount()) {
      lastMarkMs ??= performance.now();
      game.setTimerRunning(true);
      return;
    }
    settle();
    lastMarkMs = null;
    game.setTimerRunning(false);
  }

  function handleTick(): void {
    settle();
    sync();
  }

  function handleVisibilityChange(): void {
    sync();
    if (document.visibilityState === 'hidden') {
      game.flushSave();
    }
  }

  function handlePageHide(): void {
    settle();
    game.flushSave();
  }

  const interval = setInterval(handleTick, TIMER_TICK_MS);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('pagehide', handlePageHide);
  // Sync watchers: the win must stop the clock before the store writes the finished game.
  watch(() => game.locked, sync, { flush: 'sync' });
  watch(
    () => game.puzzleKey,
    () => {
      lastMarkMs = null;
      sync();
    },
    { flush: 'sync' },
  );
  sync();

  onScopeDispose(() => {
    clearInterval(interval);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    window.removeEventListener('pagehide', handlePageHide);
    settle();
    lastMarkMs = null;
    game.setTimerRunning(false);
    game.flushSave();
  });
}
