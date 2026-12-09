import { describe, expect, it } from 'vitest';

import { formatElapsed, renderFrame } from '../src/play/frame.js';
import { createPlayState, reducePlay } from '../src/play/state.js';
import type { PlayState } from '../src/play/state.js';

import { EXAMPLE5_SOLUTION, example5Board } from './helpers/playHelpers.js';

const PLAIN = { elapsedMs: 0, useColor: false };

function fresh(): PlayState {
  return createPlayState(example5Board(), EXAMPLE5_SOLUTION);
}

describe('renderFrame', () => {
  it('draws the empty example with the cursor as [x] without colour', () => {
    expect(renderFrame(fresh(), PLAIN)).toMatchInlineSnapshot(`
      "      2   3   4   3   2
          +---+---+---+---+---+
       3  |[ ]|       |   |   |  -2
          +---+   +   +   +---+
       4  |   |       |   |   |  -1
          +   +---+---+---+   +
       2  |   |   |   |   |   |  -3
          +---+---+---+   +---+
       1  |           |   |   |  -4
          +---+---+---+---+---+
       4  |   |           |   |  -1
          +---+---+---+---+---+
           -3  -2  -1  -2  -3

      arrows move  space pop  k mark  u undo  r redo  h hint  c check  q quit
      Time 0:00"
    `);
  });

  it('draws the cursor as inverse video with colour', () => {
    const frame = renderFrame(fresh(), { elapsedMs: 0, useColor: true });

    expect(frame).toContain('\u001b[7m   \u001b[0m');
    expect(frame).not.toContain('[ ]');
  });

  it('shows popped pieces as dots and kept pieces as discs, and badges the clues', () => {
    let state = fresh();
    state = reducePlay(state, { kind: 'toggleRemove' });
    state = reducePlay(state, { kind: 'move', direction: 'right' });
    state = reducePlay(state, { kind: 'toggleMark' });

    expect(renderFrame(state, PLAIN)).toMatchInlineSnapshot(`
      "      2   3   4   3   2
          +---+---+---+---+---+
       3  | · |[●]    |   |   |  -1
          +---+   +   +   +---+
       4  |   |       |   |   |  -1
          +   +---+---+---+   +
       2  |   |   |   |   |   |  -3
          +---+---+---+   +---+
       1  |           |   |   |  -4
          +---+---+---+---+---+
       4  |   |           |   |  -1
          +---+---+---+---+---+
           -2  -2  -1  -2  -3

      arrows move  space pop  k mark  u undo  r redo  h hint  c check  q quit
      Time 0:00"
    `);
  });

  it('marks the lines of a hint', () => {
    const hinted = reducePlay(fresh(), { kind: 'hint' });

    expect(renderFrame(hinted, PLAIN)).toMatchInlineSnapshot(`
      "      2   3   4   3   2
          +---+---+---+---+---+
       3  |[ ]|       |   |   |  -2
          +---+   +   +   +---+
       4  |   |       |   |   |  -1
          +   +---+---+---+   +
       2  |   |   |   |   |   |  -3
          +---+---+---+   +---+
       1 >|           |   |   |  -4
          +---+---+---+---+---+
       4  |   |           |   |  -1
          +---+---+---+---+---+
           -3  -2  -1  -2  -3

      arrows move  space pop  k mark  u undo  r redo  h hint  c check  q quit
      Time 0:00
      Hint: saturation on row 4: pop (4,1)"
    `);
  });

  it('shows the clock and the message in the footer', () => {
    const frame = renderFrame(reducePlay(fresh(), { kind: 'undo' }), {
      ...PLAIN,
      elapsedMs: 83_000,
    });

    expect(frame.split('\n').slice(-2)).toEqual(['Time 1:23', 'Nothing to undo.']);
  });
});

describe('formatElapsed', () => {
  it.each([
    [0, '0:00'],
    [999, '0:00'],
    [1000, '0:01'],
    [59_999, '0:59'],
    [60_000, '1:00'],
    [754_000, '12:34'],
  ])('writes %i ms as %s', (elapsedMs, expected) => {
    expect(formatElapsed(elapsedMs)).toBe(expected);
  });
});
