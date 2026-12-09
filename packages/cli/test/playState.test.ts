import { describe, expect, it } from 'vitest';

import { Mark } from '@game/engine';
import type { Solution } from '@game/engine';

import { keyToAction } from '../src/play/keys.js';
import { createPlayState, cursorPiece, reducePlay } from '../src/play/state.js';
import type { PlayAction, PlayState } from '../src/play/state.js';

import { EXAMPLE5_SOLUTION, EXAMPLE5_SOLVING_KEYS, example5Board } from './helpers/playHelpers.js';

const SPACE: PlayAction = { kind: 'toggleRemove' };
const MARK: PlayAction = { kind: 'toggleMark' };
/** Moves the cursor onto E, which is kept in the solution. */
const GO_TO_E = ['down'];

function start(solution: Solution | null = EXAMPLE5_SOLUTION): PlayState {
  return createPlayState(example5Board(), solution);
}

function press(state: PlayState, ...keyNames: readonly string[]): PlayState {
  return keyNames.reduce((current, name) => {
    const action = keyToAction({ name });
    if (action === null) {
      throw new Error(`no action for ${name}`);
    }
    return reducePlay(current, action);
  }, state);
}

function isUndecided(state: PlayState): boolean {
  return state.marks.every((mark) => mark === Mark.UNKNOWN);
}

describe('reducePlay', () => {
  it('starts with everything undecided and the cursor in the top-left cell', () => {
    const state = start();

    expect(isUndecided(state)).toBe(true);
    expect(state.cursor).toEqual({ row: 0, col: 0 });
    expect(state.status).toBe('playing');
  });

  it.each([
    ['pops an undecided piece', SPACE, Mark.UNKNOWN, Mark.REMOVED],
    ['restores a popped piece', SPACE, Mark.REMOVED, Mark.UNKNOWN],
    ['pops a kept piece', SPACE, Mark.KEPT, Mark.REMOVED],
    ['marks an undecided piece', MARK, Mark.UNKNOWN, Mark.KEPT],
    ['marks a popped piece', MARK, Mark.REMOVED, Mark.KEPT],
    ['unmarks a kept piece', MARK, Mark.KEPT, Mark.UNKNOWN],
  ])('%s', (_name, action, before, after) => {
    const initial = start();
    const piece = cursorPiece(initial);
    const marks = initial.marks.map((mark, id) => (id === piece ? before : mark));

    const next = reducePlay({ ...initial, marks }, action);

    expect(next.marks[piece]).toBe(after);
  });

  it('moves the cursor with the shared neighbour rules', () => {
    // B covers columns 2-3 of row 1, so two steps right reach C in column 4.
    expect(press(start(), 'right', 'right').cursor).toEqual({ row: 0, col: 3 });
  });

  it('keeps the cursor at the grid edge', () => {
    expect(press(start(), 'left', 'up').cursor).toEqual({ row: 0, col: 0 });
  });

  it('undoes and redoes a move through the engine history', () => {
    const popped = reducePlay(start(), SPACE);

    const undone = press(popped, 'u');
    const redone = press(undone, 'r');

    expect(isUndecided(undone)).toBe(true);
    expect(redone.marks).toEqual(popped.marks);
  });

  it('says so when there is nothing to undo or redo', () => {
    expect(press(start(), 'u').message).toBe('Nothing to undo.');
    expect(press(start(), 'r').message).toBe('Nothing to redo.');
  });

  it('is solved when the keys pop every piece that must go', () => {
    expect(press(start(), ...EXAMPLE5_SOLVING_KEYS).status).toBe('solved');
  });

  it('is not solved one pop short', () => {
    expect(press(start(), ...EXAMPLE5_SOLVING_KEYS.slice(0, -1)).status).toBe('playing');
  });

  it('quits', () => {
    expect(press(start(), 'q').status).toBe('quit');
  });

  it('does not change the state it was given', () => {
    const initial = start();

    reducePlay(initial, SPACE);

    expect(isUndecided(initial)).toBe(true);
    expect(initial.history.past).toEqual([]);
  });
});

describe('reducePlay hint and check', () => {
  it('hints the next logical step and marks its lines', () => {
    const next = press(start(), 'h');

    expect(next.message).toMatch(/^Hint: \S+ on (rows?|cols?) \d/u);
    expect(next.hintLines.length).toBeGreaterThan(0);
  });

  it('clears the hint after the next action', () => {
    const next = press(start(), 'h', 'right');

    expect(next.message).toBe('');
    expect(next.hintLines).toEqual([]);
  });

  it('reports a mistake before offering logic', () => {
    const wrong = press(start(), ...GO_TO_E, 'space', 'h');

    expect(wrong.message).toBe('Hint: there is a mistake. Press c to check.');
    expect(wrong.hintLines).toEqual([]);
  });

  it('check counts the wrong pieces', () => {
    expect(press(start(), 'c').message).toBe('No mistakes so far.');
    expect(press(start(), ...GO_TO_E, 'space', 'c').message).toBe('1 piece is marked wrongly.');
  });

  it('check explains that it needs the solution', () => {
    expect(press(start(null), 'c').message).toMatch(/needs the solution/u);
  });
});
