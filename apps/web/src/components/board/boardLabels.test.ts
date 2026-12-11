import { describe, expect, it } from 'vitest';

import { evaluate } from '@game/engine';

import { clueBadge, plainClueLabel } from './boardLabels';
import { EXAMPLE5_CODE, boardFromCode, marksFromDigits, nth } from './testHelpers';

describe('clueBadge', () => {
  it.each([
    ['over', { kind: 'over', delta: 2 }, '−2'],
    ['exact', { kind: 'exact', delta: 0 }, '✓'],
    ['under', { kind: 'under', delta: 1 }, '+1'],
    ['broken by kept', { kind: 'brokenKept', delta: 3 }, '!'],
  ] as const)('shows a %s clue as "%s"', (_name, display, expected) => {
    expect(clueBadge(display)).toBe(expected);
  });
});

describe('plainClueLabel', () => {
  const board = boardFromCode(EXAMPLE5_CODE);
  // Row 1 needs 3 squares; with nothing removed it has 2 too many, and this label must not say so.
  const line = nth(evaluate(board, marksFromDigits('00000000000000')).lines, 0);

  it('gives only the target', () => {
    expect(plainClueLabel(line, false)).toBe('Row 1: needs 3 squares');
  });

  it('adds "ticked" for a ticked line', () => {
    expect(plainClueLabel(line, true)).toBe('Row 1: needs 3 squares, ticked');
  });
});
