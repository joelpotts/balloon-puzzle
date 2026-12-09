import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Mark } from '@game/engine';

import { EXAMPLE5_CODE, boardFromCode, marksFromDigits } from '../components/board/testHelpers';
import { gameKey } from '../persistence/storage';
import { SAVE_DEBOUNCE_MS, useGameStore } from './gameStore';
import { useSettingsStore } from './settingsStore';

const board = boardFromCode(EXAMPLE5_CODE);
/** Pieces to remove to solve the example, A D F G I J L (solution keep = 01101001001011). */
const WINNING_PIECES = [0, 3, 5, 6, 8, 9, 11];

function newGame() {
  const game = useGameStore();
  game.load({ kind: 'code', code: EXAMPLE5_CODE }, board);
  return game;
}

function paint(game: ReturnType<typeof newGame>, pieceIds: number[]): void {
  const [first, ...rest] = pieceIds;
  if (first === undefined) {
    return;
  }
  game.strokeBegin(first, 'primary');
  for (const pieceId of rest) {
    game.strokeOver(pieceId);
  }
  game.strokeEnd();
}

function storedMarks(): unknown {
  const raw = localStorage.getItem(gameKey(EXAMPLE5_CODE));
  return raw === null ? null : (JSON.parse(raw) as { marks: unknown }).marks;
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  setActivePinia(createPinia());
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useGameStore drag-paint strokes', () => {
  // First on purpose: `pagehide` also reaches the stores of earlier tests, which still hold changes.
  it('saves the whole stroke, and not half of it mid-stroke', () => {
    const game = newGame();

    game.strokeBegin(2, 'primary');
    game.strokeOver(4);
    window.dispatchEvent(new Event('pagehide'));
    expect(storedMarks()).toBeNull();
    game.strokeEnd();
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);

    expect(storedMarks()).toBe('00101000000000');
  });

  it('updates the marks while the stroke runs and undoes as one step', () => {
    const game = newGame();

    game.strokeBegin(2, 'primary');
    game.strokeOver(4);
    expect(game.marks).toEqual(marksFromDigits('00101000000000'));
    expect(game.history.past).toHaveLength(0);
    game.strokeEnd();
    game.undo();

    expect(game.marks).toEqual(marksFromDigits('00000000000000'));
  });

  it('records the whole stroke as a single history entry', () => {
    const game = newGame();

    paint(game, [2, 4, 7]);

    expect(game.history.past).toHaveLength(1);
  });

  it('wins once, at the end of the stroke that solves the puzzle', () => {
    const game = newGame();

    game.strokeBegin(0, 'primary');
    for (const pieceId of WINNING_PIECES.slice(1)) {
      game.strokeOver(pieceId);
    }
    expect(game.completedAt).toBeNull();
    game.strokeEnd();

    expect(game.solved).toBe(true);
    expect(game.completedAt).not.toBeNull();
  });

  it('paints only pieces in the first piece source state', () => {
    const game = newGame();
    game.act(4, 'secondary');

    paint(game, [2, 4, 7]);

    expect(game.marks[2]).toBe(Mark.REMOVED);
    expect(game.marks[4]).toBe(Mark.KEPT);
    expect(game.marks[7]).toBe(Mark.REMOVED);
  });

  it('uses the cycle transition of the first piece in cycle mode', () => {
    const { settings } = useSettingsStore();
    settings.inputMode = 'cycle';
    const game = newGame();
    game.act(2, 'primary');

    paint(game, [2, 4, 7]);

    expect(game.marks[2]).toBe(Mark.KEPT);
    expect(game.marks[4]).toBe(Mark.UNKNOWN);
  });

  it('ignores strokes once the puzzle is won', () => {
    const game = newGame();
    for (const pieceId of WINNING_PIECES) {
      game.act(pieceId, 'primary');
    }

    paint(game, [1, 2]);

    expect(game.marks[1]).toBe(Mark.UNKNOWN);
  });
});
