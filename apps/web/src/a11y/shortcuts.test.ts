import { describe, expect, it } from 'vitest';

import { isTextEntry, shortcutFor } from './shortcuts';
import type { Shortcut, ShortcutKey } from './shortcuts';

function key(name: string, modifiers: Partial<ShortcutKey> = {}): ShortcutKey {
  return {
    key: name,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...modifiers,
  };
}

describe('shortcutFor', () => {
  const cases: [string, ShortcutKey, Shortcut | null][] = [
    ['Ctrl+Z', key('z', { ctrlKey: true }), 'undo'],
    ['Cmd+Z', key('z', { metaKey: true }), 'undo'],
    ['Ctrl+Shift+Z', key('Z', { ctrlKey: true, shiftKey: true }), 'redo'],
    ['Cmd+Shift+Z', key('Z', { metaKey: true, shiftKey: true }), 'redo'],
    ['Ctrl+Y', key('y', { ctrlKey: true }), 'redo'],
    ['Cmd+Y', key('y', { metaKey: true }), null],
    ['H', key('h'), 'hint'],
    ['C', key('C', { shiftKey: true }), 'check'],
    ['R', key('r'), 'reset'],
    ['?', key('?', { shiftKey: true }), 'help'],
    ['Ctrl+R (browser reload)', key('r', { ctrlKey: true }), null],
    ['Cmd+C (copy)', key('c', { metaKey: true }), null],
    ['Alt+H', key('h', { altKey: true }), null],
    ['a letter with no shortcut', key('x'), null],
  ];

  it.each(cases)('%s', (_name, event, expected) => {
    expect(shortcutFor(event)).toBe(expected);
  });
});

describe('isTextEntry', () => {
  it('is true for inputs, text areas and selects', () => {
    expect(isTextEntry(document.createElement('input'))).toBe(true);
    expect(isTextEntry(document.createElement('textarea'))).toBe(true);
    expect(isTextEntry(document.createElement('select'))).toBe(true);
  });

  it('is false for buttons and for no target', () => {
    expect(isTextEntry(document.createElement('button'))).toBe(false);
    expect(isTextEntry(null)).toBe(false);
  });
});
