import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  applyBatch,
  applyMove,
  emptyHistory,
  Mark,
  pushBatch,
  redo,
  resetBatch,
  undo,
} from '../src/index.js';
import type { History, Marks, Move, MoveBatch } from '../src/index.js';

/** Recursively freezes a value, so any mutation by the code under test throws in strict mode. */
function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    for (const child of Object.values(value)) {
      deepFreeze(child);
    }
    Object.freeze(value);
  }
  return value;
}

/** Five pieces: a mix of every mark. */
function sampleMarks(): Marks {
  return [Mark.UNKNOWN, Mark.KEPT, Mark.REMOVED, Mark.UNKNOWN, Mark.KEPT];
}

/** A batch that keeps piece 0 and removes piece 2, applied to `sampleMarks()`. */
function sampleBatch(): MoveBatch {
  return [
    { piece: 0, from: Mark.UNKNOWN, to: Mark.KEPT },
    { piece: 2, from: Mark.REMOVED, to: Mark.UNKNOWN },
  ];
}

/** Undoes until nothing is left, returning the final state. */
function undoAll(marks: Marks, history: History): { marks: Marks; history: History } {
  let state = { marks, history };
  let step = undo(state.marks, state.history);
  while (step !== null) {
    state = step;
    step = undo(state.marks, state.history);
  }
  return state;
}

/** Redoes until nothing is left, returning the final state. */
function redoAll(marks: Marks, history: History): { marks: Marks; history: History } {
  let state = { marks, history };
  let step = redo(state.marks, state.history);
  while (step !== null) {
    state = step;
    step = redo(state.marks, state.history);
  }
  return state;
}

/**
 * Turns "set piece p to mark t" wishes into valid moves on the given marks, skipping no-ops.
 * Every move's `from` is the mark the piece has at that point, so the batch always applies.
 */
function movesTowards(marks: Marks, wishes: readonly { piece: number; to: Mark }[]): MoveBatch {
  const state = [...marks];
  const batch: MoveBatch = [];
  for (const { piece, to } of wishes) {
    const from = state[piece];
    if (from !== undefined && from !== to) {
      batch.push({ piece, from, to });
      state[piece] = to;
    }
  }
  return batch;
}

describe('emptyHistory', () => {
  it('has nothing to undo or redo', () => {
    expect(emptyHistory()).toEqual({ past: [], future: [] });
  });
});

describe('applyBatch', () => {
  it('returns a new array with the moves applied in order', () => {
    const marks = deepFreeze(sampleMarks());
    const batch = deepFreeze(sampleBatch());

    const next = applyBatch(marks, batch);

    expect(next).toEqual([Mark.KEPT, Mark.KEPT, Mark.UNKNOWN, Mark.UNKNOWN, Mark.KEPT]);
    expect(next).not.toBe(marks);
  });

  it('applies a batch that touches the same piece twice', () => {
    const batch = deepFreeze([
      { piece: 1, from: Mark.UNKNOWN, to: Mark.KEPT },
      { piece: 1, from: Mark.KEPT, to: Mark.REMOVED },
    ]);

    expect(applyBatch([Mark.UNKNOWN, Mark.UNKNOWN], batch)).toEqual([Mark.UNKNOWN, Mark.REMOVED]);
  });

  it('throws naming applyBatch when a move is stale', () => {
    const batch = deepFreeze([{ piece: 0, from: Mark.REMOVED, to: Mark.KEPT }]);

    expect(() => applyBatch(deepFreeze(sampleMarks()), batch)).toThrow(/applyBatch/);
  });

  it('throws when a stale move comes later in the batch', () => {
    const batch = deepFreeze([
      { piece: 0, from: Mark.UNKNOWN, to: Mark.KEPT },
      { piece: 0, from: Mark.UNKNOWN, to: Mark.REMOVED },
    ]);

    expect(() => applyBatch(deepFreeze(sampleMarks()), batch)).toThrow(/applyBatch/);
  });
});

describe('applyMove', () => {
  it('applies a single move as a new array', () => {
    const marks = deepFreeze(sampleMarks());
    const move: Move = { piece: 3, from: Mark.UNKNOWN, to: Mark.REMOVED };

    expect(applyMove(marks, deepFreeze(move))[3]).toBe(Mark.REMOVED);
    expect(marks[3]).toBe(Mark.UNKNOWN);
  });

  it('throws when the move is stale', () => {
    const move = deepFreeze({ piece: 3, from: Mark.KEPT, to: Mark.REMOVED });

    expect(() => applyMove(deepFreeze(sampleMarks()), move)).toThrow(/applyBatch/);
  });
});

describe('pushBatch', () => {
  it('appends the batch to past', () => {
    const history = pushBatch(emptyHistory(), deepFreeze(sampleBatch()));

    expect(history.past).toEqual([sampleBatch()]);
    expect(history.future).toEqual([]);
  });

  it('clears future', () => {
    const start = deepFreeze({ past: [], future: [sampleBatch()] });

    expect(pushBatch(start, deepFreeze(sampleBatch())).future).toEqual([]);
  });

  it('ignores an empty batch', () => {
    const start = deepFreeze({ past: [sampleBatch()], future: [sampleBatch()] });

    expect(pushBatch(start, [])).toEqual(start);
  });
});

describe('undo and redo', () => {
  it('round-trips: push, undo, then redo', () => {
    const marks = deepFreeze(sampleMarks());
    const batch = deepFreeze(sampleBatch());
    const pushed = pushBatch(emptyHistory(), batch);
    const after = applyBatch(marks, batch);

    const undone = undo(after, deepFreeze(pushed));
    if (undone === null) {
      throw new Error('expected an undo step');
    }
    const redone = redo(undone.marks, deepFreeze(undone.history));

    expect(undone).toEqual({ marks, history: { past: [], future: [batch] } });
    expect(redone).toEqual({ marks: after, history: { past: [batch], future: [] } });
  });

  it('clears the redo stack when a new batch is pushed after an undo', () => {
    const first = sampleBatch();
    const second = [{ piece: 1, from: Mark.KEPT, to: Mark.REMOVED }];
    const pushed = pushBatch(emptyHistory(), first);
    const undone = undo(applyBatch(sampleMarks(), first), pushed);
    if (undone === null) {
      throw new Error('expected an undo step');
    }

    const repushed = pushBatch(undone.history, second);

    expect(repushed.future).toEqual([]);
    expect(redo(undone.marks, repushed)).toBeNull();
  });

  it('returns null when undoing with an empty history', () => {
    expect(undo(sampleMarks(), emptyHistory())).toBeNull();
  });

  it('returns null when redoing with an empty future', () => {
    const pushed = pushBatch(emptyHistory(), sampleBatch());

    expect(redo(applyBatch(sampleMarks(), sampleBatch()), pushed)).toBeNull();
  });

  it('undoes a batch that touches one piece twice in one step', () => {
    const batch = [
      { piece: 1, from: Mark.UNKNOWN, to: Mark.KEPT },
      { piece: 1, from: Mark.KEPT, to: Mark.REMOVED },
    ];
    const marks = deepFreeze([Mark.UNKNOWN, Mark.UNKNOWN]);
    const pushed = pushBatch(emptyHistory(), deepFreeze(batch));

    const undone = undo(applyBatch(marks, batch), deepFreeze(pushed));

    expect(undone?.marks).toEqual([Mark.UNKNOWN, Mark.UNKNOWN]);
  });

  it('throws naming undo when the marks no longer match the batch', () => {
    const pushed = pushBatch(emptyHistory(), sampleBatch());

    expect(() => undo(sampleMarks(), deepFreeze(pushed))).toThrow(/undo/);
  });
});

describe('reset as one undoable step', () => {
  it('builds a batch that sets every non-UNKNOWN piece to UNKNOWN', () => {
    expect(resetBatch(deepFreeze(sampleMarks()))).toEqual([
      { piece: 1, from: Mark.KEPT, to: Mark.UNKNOWN },
      { piece: 2, from: Mark.REMOVED, to: Mark.UNKNOWN },
      { piece: 4, from: Mark.KEPT, to: Mark.UNKNOWN },
    ]);
  });

  it('is empty when every piece is already UNKNOWN', () => {
    expect(resetBatch([Mark.UNKNOWN, Mark.UNKNOWN])).toEqual([]);
  });

  it('applies in one step and undoes in one step', () => {
    const marks = deepFreeze(sampleMarks());
    const reset = deepFreeze(resetBatch(marks));
    const pushed = pushBatch(emptyHistory(), reset);

    const cleared = applyBatch(marks, reset);
    const undone = undo(cleared, deepFreeze(pushed));

    expect(cleared.every((mark) => mark === Mark.UNKNOWN)).toBe(true);
    expect(undone).toEqual({ marks, history: { past: [], future: [reset] } });
  });
});

describe('JSON round trip', () => {
  it('keeps undo and redo working on a parsed history', () => {
    const batch = sampleBatch();
    const pushed = pushBatch(emptyHistory(), batch);
    const parsed = JSON.parse(JSON.stringify(pushed)) as History;
    const after = applyBatch(sampleMarks(), batch);

    expect(undo(after, parsed)?.marks).toEqual(sampleMarks());
  });
});

describe('history properties', () => {
  const markArb = fc.constantFrom(Mark.UNKNOWN, Mark.REMOVED, Mark.KEPT);
  const scenarioArb = fc.integer({ min: 3, max: 12 }).chain((size) =>
    fc.record({
      initial: fc.array(markArb, { minLength: size, maxLength: size }),
      steps: fc.array(
        fc.array(fc.record({ piece: fc.integer({ min: 0, max: size - 1 }), to: markArb }), {
          maxLength: 8,
        }),
        { maxLength: 12 },
      ),
    }),
  );

  it('undoing every batch restores the original marks, and redoing restores the final marks', () => {
    fc.assert(
      fc.property(scenarioArb, ({ initial, steps }) => {
        let marks = deepFreeze(initial);
        let history = emptyHistory();
        for (const wishes of steps) {
          const batch = deepFreeze(movesTowards(marks, wishes));
          marks = applyBatch(marks, batch);
          history = pushBatch(history, batch);
        }
        const finalMarks = marks;

        const undone = undoAll(deepFreeze(finalMarks), deepFreeze(history));
        const redone = redoAll(undone.marks, undone.history);

        expect(undone.marks).toEqual(initial);
        expect(undone.history.past).toEqual([]);
        expect(undone.history.future.length).toBe(history.past.length);
        expect(redone.marks).toEqual(finalMarks);
        expect(redone.history.future).toEqual([]);
      }),
      { seed: 42, numRuns: 200 },
    );
  });
});
