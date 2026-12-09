import type { NeighbourDirection } from '@game/engine';

import type { PlayAction } from './state.js';

/** The fields of a `node:readline` keypress event that the mapping looks at. */
export interface KeyPress {
  name?: string | undefined;
  ctrl?: boolean | undefined;
  meta?: boolean | undefined;
}

const ARROW_KEYS: Readonly<Record<string, NeighbourDirection>> = {
  left: 'left',
  right: 'right',
  up: 'up',
  down: 'down',
  home: 'rowStart',
  end: 'rowEnd',
  pageup: 'colStart',
  pagedown: 'colEnd',
};

const LETTER_KEYS: Readonly<Record<string, PlayAction>> = {
  space: { kind: 'toggleRemove' },
  k: { kind: 'toggleMark' },
  u: { kind: 'undo' },
  r: { kind: 'redo' },
  h: { kind: 'hint' },
  c: { kind: 'check' },
  q: { kind: 'quit' },
};

/** The action a key stands for, or `null` for a key that does nothing. Ctrl+C quits like `q`. */
export function keyToAction(key: KeyPress | undefined): PlayAction | null {
  const name = key?.name;
  if (name === undefined || key?.meta === true) {
    return null;
  }
  if (key?.ctrl === true) {
    return name === 'c' ? { kind: 'quit' } : null;
  }
  const direction = ARROW_KEYS[name];
  if (direction !== undefined) {
    return { kind: 'move', direction };
  }
  return LETTER_KEYS[name] ?? null;
}
