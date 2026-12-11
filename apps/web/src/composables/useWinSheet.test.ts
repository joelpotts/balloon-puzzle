import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { effectScope, nextTick } from 'vue';
import type { EffectScope } from 'vue';

import { EXAMPLE5_CODE, boardFromCode } from '../components/board/testHelpers';
import { nonUniqueCode } from '../engine/testPuzzles';
import { useGameStore } from '../stores/gameStore';
import type { GameSource } from '../stores/gameStore';
import { useWinSheet } from './useWinSheet';

/** Removing these seven pieces solves the PLAN §3.3 example. */
const WINNING_PIECES = [0, 3, 5, 6, 8, 9, 11];

const EXAMPLE: GameSource = { kind: 'code', code: EXAMPLE5_CODE };
const OTHER: GameSource = { kind: 'code', code: nonUniqueCode() };

let scope: EffectScope;

beforeEach(() => {
  localStorage.clear();
  setActivePinia(createPinia());
  scope = effectScope();
});

afterEach(() => {
  scope.stop();
});

function loadExample(): ReturnType<typeof useGameStore> {
  const game = useGameStore();
  game.load(EXAMPLE, boardFromCode(EXAMPLE5_CODE));
  return game;
}

function solve(game: ReturnType<typeof useGameStore>): void {
  for (const piece of WINNING_PIECES) {
    game.act(piece, 'primary');
  }
}

describe('useWinSheet', () => {
  it('opens when a move wins the puzzle on screen, and closes on request', async () => {
    const game = loadExample();
    const sheet = scope.run(() => useWinSheet())!;

    solve(game);
    await nextTick();

    expect(sheet.isOpen.value).toBe(true);
    sheet.close();
    expect(sheet.isOpen.value).toBe(false);
  });

  it('stays closed when a finished puzzle is loaded while the screen is open', async () => {
    const game = loadExample();
    solve(game);
    game.load(OTHER, boardFromCode(nonUniqueCode()));
    const sheet = scope.run(() => useWinSheet())!;

    game.load(EXAMPLE, boardFromCode(EXAMPLE5_CODE));
    await nextTick();

    expect(game.locked).toBe(true);
    expect(sheet.isOpen.value).toBe(false);
  });

  it('stays closed when the screen opens on a finished puzzle', async () => {
    const game = loadExample();
    solve(game);

    const sheet = scope.run(() => useWinSheet())!;
    await nextTick();

    expect(sheet.isOpen.value).toBe(false);
  });
});
