import { describe, expect, it } from 'vitest';

import { emptyHistory, Mark, pushBatch, undo as undoHistory } from '@game/engine';
import type { Marks } from '@game/engine';

import { startStroke, strokeStep } from './strokeStep';

const { UNKNOWN, REMOVED, KEPT } = Mark;

describe('strokeStep', () => {
  it('paints a piece whose mark is the stroke source', () => {
    const marks: Marks = [UNKNOWN, UNKNOWN];

    const result = strokeStep(marks, startStroke(UNKNOWN, REMOVED), 1);

    expect(result.marks).toEqual([UNKNOWN, REMOVED]);
    expect(result.stroke.moves).toEqual([{ piece: 1, from: UNKNOWN, to: REMOVED }]);
  });

  it('skips pieces that are not in the source state, and remembers them', () => {
    const marks: Marks = [KEPT, REMOVED, UNKNOWN];
    let state = { marks, stroke: startStroke(UNKNOWN, REMOVED) };

    state = strokeStep(state.marks, state.stroke, 0);
    state = strokeStep(state.marks, state.stroke, 1);
    state = strokeStep(state.marks, state.stroke, 2);

    expect(state.marks).toEqual([KEPT, REMOVED, REMOVED]);
    expect(state.stroke.moves).toHaveLength(1);
    expect(state.stroke.visited).toEqual([0, 1, 2]);
  });

  it('does not apply to a revisited piece', () => {
    const first = strokeStep([UNKNOWN], startStroke(UNKNOWN, REMOVED), 0);

    const again = strokeStep(first.marks, first.stroke, 0);

    expect(again.marks).toBe(first.marks);
    expect(again.stroke).toBe(first.stroke);
  });

  it('does not re-paint a piece that was skipped earlier in the stroke', () => {
    const skipped = strokeStep([KEPT], startStroke(UNKNOWN, REMOVED), 0);

    const again = strokeStep([UNKNOWN], skipped.stroke, 0);

    expect(again.marks).toEqual([UNKNOWN]);
    expect(again.stroke.moves).toEqual([]);
  });

  it('ignores a piece that does not exist', () => {
    const marks: Marks = [UNKNOWN];

    expect(strokeStep(marks, startStroke(UNKNOWN, REMOVED), 5).marks).toBe(marks);
  });

  it('produces one batch that a single undo reverts', () => {
    const start: Marks = [UNKNOWN, UNKNOWN, UNKNOWN];
    let state = { marks: start, stroke: startStroke(UNKNOWN, KEPT) };
    for (const pieceId of [0, 1, 2]) {
      state = strokeStep(state.marks, state.stroke, pieceId);
    }

    const history = pushBatch(emptyHistory(), state.stroke.moves);
    const undone = undoHistory(state.marks, history);

    expect(state.marks).toEqual([KEPT, KEPT, KEPT]);
    expect(history.past).toHaveLength(1);
    expect(undone?.marks).toEqual(start);
  });
});
