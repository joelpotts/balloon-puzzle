import { emitKeypressEvents } from 'node:readline';

import { keyToAction } from './keys.js';
import type { KeyPress } from './keys.js';
import { renderFrame } from './frame.js';
import { reducePlay } from './state.js';
import type { PlayState } from './state.js';

const CLOCK_TICK_MS = 1000;
const ENTER_SCREEN = '\u001b[?1049h\u001b[?25l';
/** Leaves the alternate screen and shows the cursor again. */
const LEAVE_SCREEN = '\u001b[?25h\u001b[?1049l';
const CLEAR_SCREEN = '\u001b[H\u001b[2J';
const QUIT_SIGNALS = ['SIGTERM', 'SIGHUP'] as const;

/** What a session needs from the terminal; `process.stdin` and `process.stdout` fit, and so do test doubles. */
export interface PlayTerminal {
  input: NodeJS.ReadableStream & { setRawMode?: (mode: boolean) => unknown };
  output: { write: (text: string) => unknown };
  /** False for `NO_COLOR`. */
  useColor: boolean;
  /** The clock in milliseconds; only differences are used. */
  now: () => number;
}

/** How a session ended, with the final state. */
export interface PlayOutcome {
  state: PlayState;
  elapsedMs: number;
}

/** True unless `NO_COLOR` is set to a non-empty value (https://no-color.org). */
export function isColorEnabled(env: { readonly NO_COLOR?: string | undefined }): boolean {
  const noColor = env.NO_COLOR;
  return noColor === undefined || noColor === '';
}

/**
 * Runs the interactive loop until the puzzle is solved or the player quits (`q`, Ctrl+C,
 * SIGTERM or SIGHUP). The terminal is put back (raw mode off, cursor shown, normal screen)
 * whichever way this returns or throws, and also when the process exits.
 */
export async function runPlaySession(
  terminal: PlayTerminal,
  initial: PlayState,
): Promise<PlayOutcome> {
  const startMs = terminal.now();
  let state = initial;
  const elapsed = (): number => terminal.now() - startMs;
  const draw = (): void => {
    const frame = renderFrame(state, { elapsedMs: elapsed(), useColor: terminal.useColor });
    terminal.output.write(CLEAR_SCREEN + frame.replaceAll('\n', '\r\n'));
  };
  const restoreTerminal = restoreOnce(terminal);
  let stopListening = (): void => undefined;
  process.once('exit', restoreTerminal);

  try {
    return await new Promise<PlayOutcome>((resolve, reject) => {
      const finish = (finalState: PlayState): void => {
        state = finalState;
        resolve({ state, elapsedMs: elapsed() });
      };
      const onKeypress = (_text: string | undefined, key: KeyPress | undefined): void => {
        try {
          const action = keyToAction(key);
          if (action === null) {
            return;
          }
          state = reducePlay(state, action);
          draw();
          if (state.status !== 'playing') {
            finish(state);
          }
        } catch (error) {
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      };
      const onQuitSignal = (): void => finish({ ...state, status: 'quit' });
      const clock = setInterval(draw, CLOCK_TICK_MS);
      stopListening = (): void => {
        clearInterval(clock);
        terminal.input.off('keypress', onKeypress);
        for (const signal of QUIT_SIGNALS) {
          process.off(signal, onQuitSignal);
        }
      };

      emitKeypressEvents(terminal.input);
      terminal.input.setRawMode?.(true);
      terminal.input.resume();
      terminal.output.write(ENTER_SCREEN);
      draw();
      terminal.input.on('keypress', onKeypress);
      for (const signal of QUIT_SIGNALS) {
        process.once(signal, onQuitSignal);
      }
    });
  } finally {
    stopListening();
    restoreTerminal();
    process.off('exit', restoreTerminal);
  }
}

/** Puts the terminal back; safe to call twice, so every exit path can call it. */
function restoreOnce(terminal: PlayTerminal): () => void {
  let isRestored = false;
  return () => {
    if (isRestored) {
      return;
    }
    isRestored = true;
    terminal.input.setRawMode?.(false);
    terminal.input.pause();
    terminal.output.write(LEAVE_SCREEN);
  };
}
