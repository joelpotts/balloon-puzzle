import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope } from 'vue';
import type { EffectScope } from 'vue';

import { EXAMPLE5_CODE, boardFromCode } from '../components/board/testHelpers';
import { gameKey } from '../persistence/storage';
import { useGameStore } from '../stores/gameStore';
import { TIMER_TICK_MS, formatElapsed, formatElapsedWords, useGameTimer } from './useGameTimer';

vi.mock('../engine/useEngineWorker', () => ({
  useEngineWorker: () => ({ analyse: () => Promise.reject(new Error('no worker in this test')) }),
}));

const board = boardFromCode(EXAMPLE5_CODE);
const SOURCE = { kind: 'code', code: EXAMPLE5_CODE } as const;
/** Pieces to remove to solve the example, A D F G I J L (solution keep = 01101001001011). */
const WINNING_PIECES = [0, 3, 5, 6, 8, 9, 11];
const ONE_SECOND_MS = 1000;

let scope: EffectScope | null = null;

function setVisibility(state: 'visible' | 'hidden'): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  document.dispatchEvent(new Event('visibilitychange'));
}

function startTimer(): ReturnType<typeof useGameStore> {
  const game = useGameStore();
  game.load(SOURCE, board);
  scope = effectScope();
  scope.run(useGameTimer);
  return game;
}

function stopTimer(): void {
  scope?.stop();
  scope = null;
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  setActivePinia(createPinia());
  setVisibility('visible');
});

afterEach(() => {
  scope?.stop();
  scope = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('formatElapsed', () => {
  it.each([
    [0, '0:00'],
    [999, '0:00'],
    [1000, '0:01'],
    [59_999, '0:59'],
    [60_000, '1:00'],
    [3_599_000, '59:59'],
    [3_600_000, '1:00:00'],
    [3_723_000, '1:02:03'],
    [-5, '0:00'],
  ])('shows %i ms as %s', (elapsedMs, expected) => {
    expect(formatElapsed(elapsedMs)).toBe(expected);
  });
});

describe('formatElapsedWords', () => {
  it.each([
    [0, '0 seconds'],
    [1000, '1 second'],
    [60_000, '1 minute'],
    [272_000, '4 minutes 32 seconds'],
    [3_723_000, '1 hour 2 minutes 3 seconds'],
    [3_600_000, '1 hour'],
  ])('says %i ms as "%s"', (elapsedMs, expected) => {
    expect(formatElapsedWords(elapsedMs)).toBe(expected);
  });
});

describe('useGameTimer', () => {
  it('counts the time a visible tab is open', () => {
    const game = startTimer();

    vi.advanceTimersByTime(5 * ONE_SECOND_MS);

    expect(game.elapsedMs).toBe(5 * ONE_SECOND_MS);
    expect(game.timerRunning).toBe(true);
  });

  it('pauses while the tab is hidden and goes on when it is visible again', () => {
    const game = startTimer();
    vi.advanceTimersByTime(2 * ONE_SECOND_MS);

    setVisibility('hidden');
    vi.advanceTimersByTime(30 * ONE_SECOND_MS);
    const whileHidden = game.elapsedMs;
    setVisibility('visible');
    vi.advanceTimersByTime(3 * ONE_SECOND_MS);

    expect(whileHidden).toBe(2 * ONE_SECOND_MS);
    expect(game.elapsedMs).toBe(5 * ONE_SECOND_MS);
  });

  it('adds up the partial tick when the tab is hidden', () => {
    const game = startTimer();

    vi.advanceTimersByTime(TIMER_TICK_MS + TIMER_TICK_MS / 2);
    setVisibility('hidden');

    expect(game.elapsedMs).toBe(TIMER_TICK_MS + TIMER_TICK_MS / 2);
  });

  it('writes the time with the game when the tab is hidden', () => {
    const game = startTimer();

    vi.advanceTimersByTime(4 * ONE_SECOND_MS);
    setVisibility('hidden');

    const stored = JSON.parse(localStorage.getItem(gameKey(EXAMPLE5_CODE)) ?? '{}') as {
      elapsedMs?: number;
    };
    expect(stored.elapsedMs).toBe(game.elapsedMs);
    expect(stored.elapsedMs).toBe(4 * ONE_SECOND_MS);
  });

  it('freezes at the win', () => {
    const game = startTimer();
    vi.advanceTimersByTime(ONE_SECOND_MS + TIMER_TICK_MS / 2);

    for (const pieceId of WINNING_PIECES) {
      game.act(pieceId, 'primary');
    }
    const atWin = game.elapsedMs;
    vi.advanceTimersByTime(60 * ONE_SECOND_MS);

    expect(game.locked).toBe(true);
    expect(atWin).toBe(ONE_SECOND_MS + TIMER_TICK_MS / 2);
    expect(game.elapsedMs).toBe(atWin);
    expect(game.timerRunning).toBe(false);
  });

  it('does not count when the system clock jumps', () => {
    const game = startTimer();

    vi.advanceTimersByTime(ONE_SECOND_MS);
    vi.setSystemTime(Date.now() + 3_600_000);
    vi.advanceTimersByTime(ONE_SECOND_MS);

    expect(game.elapsedMs).toBe(2 * ONE_SECOND_MS);
  });

  it('goes on from the saved time when a game is restored', () => {
    const first = startTimer();
    vi.advanceTimersByTime(3 * ONE_SECOND_MS);
    first.flushSave();
    stopTimer();

    setActivePinia(createPinia());
    const restored = startTimer();
    vi.advanceTimersByTime(2 * ONE_SECOND_MS);

    expect(restored.elapsedMs).toBe(5 * ONE_SECOND_MS);
  });
});
