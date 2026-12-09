import { describe, expect, it } from 'vitest';

import { keyToAction } from '../src/play/keys.js';
import type { PlayAction } from '../src/play/state.js';

describe('keyToAction', () => {
  it.each<[string, PlayAction]>([
    ['left', { kind: 'move', direction: 'left' }],
    ['right', { kind: 'move', direction: 'right' }],
    ['up', { kind: 'move', direction: 'up' }],
    ['down', { kind: 'move', direction: 'down' }],
    ['home', { kind: 'move', direction: 'rowStart' }],
    ['end', { kind: 'move', direction: 'rowEnd' }],
    ['pageup', { kind: 'move', direction: 'colStart' }],
    ['pagedown', { kind: 'move', direction: 'colEnd' }],
    ['space', { kind: 'toggleRemove' }],
    ['k', { kind: 'toggleMark' }],
    ['u', { kind: 'undo' }],
    ['r', { kind: 'redo' }],
    ['h', { kind: 'hint' }],
    ['c', { kind: 'check' }],
    ['q', { kind: 'quit' }],
  ])('maps %s to its action', (name, expected) => {
    expect(keyToAction({ name })).toEqual(expected);
  });

  it('quits on Ctrl+C', () => {
    expect(keyToAction({ name: 'c', ctrl: true })).toEqual({ kind: 'quit' });
  });

  it('ignores other Ctrl and Meta combinations and unknown keys', () => {
    expect(keyToAction({ name: 'u', ctrl: true })).toBeNull();
    expect(keyToAction({ name: 'h', meta: true })).toBeNull();
    expect(keyToAction({ name: 'z' })).toBeNull();
    expect(keyToAction({})).toBeNull();
    expect(keyToAction(undefined)).toBeNull();
  });
});
