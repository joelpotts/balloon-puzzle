import { PassThrough } from 'node:stream';

import { buildBoard, decodeCode } from '@game/engine';
import type { Board, Puzzle, Solution } from '@game/engine';

import type { PlayTerminal } from '../../src/play/session.js';

import { EXAMPLE5_CODE } from './puzzleFiles.js';

/** The unique solution of the example: keep B C E H K M N. */
export const EXAMPLE5_SOLUTION: Solution = [...'01101001001011'].map((digit) => digit === '1');

/**
 * Key names that pop A, D, F, G, I, L and J of the example, starting with the cursor in the
 * top-left cell. That is enough to solve it: the kept pieces stay undecided.
 */
export const EXAMPLE5_SOLVING_KEYS: readonly string[] = [
  // A
  'space',
  // D
  ...['right', 'right', 'right', 'space'],
  // F
  ...['down', 'space'],
  // G
  ...['left', 'left', 'down', 'left', 'space'],
  // I
  ...['right', 'right', 'space'],
  // L
  ...['down', 'left', 'space'],
  // J
  ...['up', 'space'],
];

/** The bytes a terminal sends for each key name used in the tests. */
export const KEY_BYTES: Readonly<Record<string, string>> = {
  space: ' ',
  up: '\u001b[A',
  down: '\u001b[B',
  right: '\u001b[C',
  left: '\u001b[D',
  ctrlC: '\u0003',
};

/** The decoded example puzzle. */
export function example5Puzzle(): Puzzle {
  const decoded = decodeCode(EXAMPLE5_CODE);
  if (!decoded.ok) {
    throw new Error(decoded.error.message);
  }
  return decoded.value;
}

/** The example as a board. */
export function example5Board(): Board {
  return buildBoard(example5Puzzle());
}

/** A terminal double: type into `input`, read what was drawn from `written`, see raw mode in `rawModes`. */
export interface FakeTerminal {
  terminal: PlayTerminal;
  input: PassThrough;
  written: string[];
  /** Every value `setRawMode` was called with. */
  rawModes: boolean[];
}

/** Options for `fakeTerminal`. */
export interface FakeTerminalOptions {
  /** How far the clock advances on every read. Default 0. */
  tickMs?: number;
  useColor?: boolean;
  /** Called with every written text before it is stored; may throw to simulate a failure. */
  onWrite?: (text: string, writeCount: number) => void;
}

/** Builds a terminal whose clock starts at 0 and advances by `tickMs` on every read. */
export function fakeTerminal(options: FakeTerminalOptions = {}): FakeTerminal {
  const rawModes: boolean[] = [];
  const written: string[] = [];
  const input = Object.assign(new PassThrough(), {
    setRawMode: (mode: boolean): void => {
      rawModes.push(mode);
    },
  });
  let nowMs = 0;
  const terminal: PlayTerminal = {
    input,
    output: {
      write: (text) => {
        options.onWrite?.(text, written.length);
        written.push(text);
      },
    },
    useColor: options.useColor ?? false,
    now: () => {
      const current = nowMs;
      nowMs += options.tickMs ?? 0;
      return current;
    },
  };
  return { terminal, input, written, rawModes };
}
