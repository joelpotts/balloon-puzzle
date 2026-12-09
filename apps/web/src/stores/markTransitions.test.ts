import { describe, expect, it } from 'vitest';

import { Mark } from '@game/engine';

import type { PieceAction } from '../components/board/pieceAction';
import { nextMark } from './markTransitions';
import type { InputMode } from './settingsStore';

const { UNKNOWN, REMOVED, KEPT } = Mark;

describe('nextMark', () => {
  it.each<[InputMode, PieceAction, Mark, Mark]>([
    ['tool', 'primary', UNKNOWN, REMOVED],
    ['tool', 'primary', REMOVED, UNKNOWN],
    ['tool', 'primary', KEPT, REMOVED],
    ['tool', 'secondary', UNKNOWN, KEPT],
    ['tool', 'secondary', REMOVED, KEPT],
    ['tool', 'secondary', KEPT, UNKNOWN],
    ['cycle', 'primary', UNKNOWN, REMOVED],
    ['cycle', 'primary', REMOVED, KEPT],
    ['cycle', 'primary', KEPT, UNKNOWN],
    ['cycle', 'secondary', UNKNOWN, KEPT],
    ['cycle', 'secondary', REMOVED, KEPT],
    ['cycle', 'secondary', KEPT, UNKNOWN],
  ])('in %s mode, %s on mark %i gives mark %i', (mode, action, current, expected) => {
    expect(nextMark(current, action, mode)).toBe(expected);
  });
});
