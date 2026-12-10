import { describe, expect, it } from 'vitest';

import { Mark } from '@game/engine';
import type { Step } from '@game/engine';

import { NO_HIGHLIGHT, highlightFromStep } from './boardHighlight';
import { EXAMPLE5_CODE, boardFromCode, marksFromDigits } from './testHelpers';

const board = boardFromCode(EXAMPLE5_CODE);
const NOTHING_DECIDED = '00000000000000';

/** Row 1 (line 0) holds the pieces 0 to 3; a step that decides piece 1. */
function stepOnRowOne(lines: number[] = [0]): Step {
  return {
    technique: 'line-saturation',
    level: 1,
    lines,
    decisions: [{ piece: 1, value: Mark.REMOVED }],
    detail: {},
  };
}

describe('highlightFromStep', () => {
  it('has nothing to highlight without a step', () => {
    expect(highlightFromStep(board, marksFromDigits(NOTHING_DECIDED), null)).toEqual(NO_HIGHLIGHT);
  });

  it('makes the decided pieces the target and the other pieces of its lines involved', () => {
    const highlight = highlightFromStep(board, marksFromDigits(NOTHING_DECIDED), stepOnRowOne());

    expect(highlight.lines).toEqual([0]);
    expect(highlight.pieces.target).toEqual([1]);
    expect(highlight.pieces.involved).toEqual([0, 2, 3]);
  });

  it('leaves out removed pieces and keeps kept ones', () => {
    // Piece 0 removed, piece 2 kept.
    const marks = [...marksFromDigits(NOTHING_DECIDED)];
    marks[0] = Mark.REMOVED;
    marks[2] = Mark.KEPT;

    const { involved } = highlightFromStep(board, marks, stepOnRowOne()).pieces;

    expect(involved).toEqual([2, 3]);
  });

  it('lists a piece shared by two lines once, in ascending order', () => {
    // Piece 1 is 2 tall, so it sits in lines 0 and 1.
    const { pieces } = highlightFromStep(
      board,
      marksFromDigits(NOTHING_DECIDED),
      stepOnRowOne([0, 1]),
    );

    expect(pieces.involved).toEqual([...new Set(pieces.involved)].sort((a, b) => a - b));
    expect(pieces.involved).not.toContain(1);
    expect(pieces.involved.length).toBeGreaterThan(3);
  });
});
