import { beforeEach, describe, expect, it } from 'vitest';

import { encodeCode } from '@game/engine';

import { EXAMPLE5_CODE, boardFromCode } from '../components/board/testHelpers';
import { gameKey } from '../persistence/storage';
import { findSavedDailyBoard } from './savedDaily';

const DATE = '2027-01-04';

function storeSave(value: unknown): void {
  localStorage.setItem(gameKey(`daily-${DATE}`), JSON.stringify(value));
}

beforeEach(() => {
  localStorage.clear();
});

describe('findSavedDailyBoard', () => {
  it('gives the board of the share code stored in the daily save', () => {
    storeSave({ marks: '0', code: EXAMPLE5_CODE });

    const board = findSavedDailyBoard(DATE);

    expect(board === null ? null : encodeCode(board.puzzle)).toBe(EXAMPLE5_CODE);
    expect(board?.puzzle.pieces).toHaveLength(boardFromCode(EXAMPLE5_CODE).puzzle.pieces.length);
  });

  it.each([
    ['no save', undefined],
    ['a save without a code', { marks: '0' }],
    ['a code that is not a string', { code: 5 }],
    ['a code that does not decode', { code: 'not-a-code' }],
  ])('gives null for %s', (_name, save) => {
    if (save !== undefined) {
      storeSave(save);
    }

    expect(findSavedDailyBoard(DATE)).toBeNull();
  });

  it('gives null for a corrupt save instead of throwing', () => {
    localStorage.setItem(gameKey(`daily-${DATE}`), '{not json');

    expect(findSavedDailyBoard(DATE)).toBeNull();
  });
});
