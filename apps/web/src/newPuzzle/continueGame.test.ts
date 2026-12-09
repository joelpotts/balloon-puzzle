import { beforeEach, describe, expect, it } from 'vitest';

import { EXAMPLE5_CODE } from '../components/board/testHelpers';
import { saveGame } from '../persistence/storage';
import { findContinueGame, formatElapsed } from './continueGame';

const SAVE = { elapsedMs: 65_000 };

beforeEach(() => {
  localStorage.clear();
});

describe('findContinueGame', () => {
  it('is null when nothing is saved', () => {
    expect(findContinueGame()).toBeNull();
  });

  it('offers an unfinished free-play game with its size and elapsed time', () => {
    saveGame(EXAMPLE5_CODE, SAVE, false);

    expect(findContinueGame()).toEqual({ code: EXAMPLE5_CODE, size: 5, elapsedMs: 65_000 });
  });

  it('skips finished games and daily games', () => {
    saveGame(EXAMPLE5_CODE, SAVE, true);
    saveGame('daily-2026-12-09', SAVE, false);

    expect(findContinueGame()).toBeNull();
  });
});

describe('formatElapsed', () => {
  it.each([
    [0, '0:00'],
    [65_000, '1:05'],
    [3_599_000, '59:59'],
    [3_600_000, '1:00:00'],
  ])('formats %i ms as %s', (elapsedMs, text) => {
    expect(formatElapsed(elapsedMs)).toBe(text);
  });
});
