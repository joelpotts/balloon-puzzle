import { describe, expect, it } from 'vitest';

import { playGame } from '../src/commands/play.js';
import { isColorEnabled, runPlaySession } from '../src/play/session.js';
import { createPlayState } from '../src/play/state.js';

import {
  EXAMPLE5_SOLUTION,
  EXAMPLE5_SOLVING_KEYS,
  KEY_BYTES,
  example5Board,
  example5Puzzle,
  fakeTerminal,
} from './helpers/playHelpers.js';
import type { FakeTerminal } from './helpers/playHelpers.js';
import { EXAMPLE5_CODE } from './helpers/puzzleFiles.js';

const SHOW_CURSOR = '\u001b[?25h';
const LEAVE_SCREEN = '\u001b[?1049l';

/** Types the keys one after another, as a person would. */
function typeKeys(input: FakeTerminal['input'], keyNames: readonly string[]): void {
  for (const name of keyNames) {
    input.write(KEY_BYTES[name] ?? name);
  }
}

function startGame(): ReturnType<typeof createPlayState> {
  return createPlayState(example5Board(), EXAMPLE5_SOLUTION);
}

function expectRestored(fake: FakeTerminal): void {
  expect(fake.rawModes).toEqual([true, false]);
  expect(fake.written.at(-1)).toBe(`${SHOW_CURSOR}${LEAVE_SCREEN}`);
}

describe('runPlaySession', () => {
  it('solves the example from a scripted key sequence and restores the terminal', async () => {
    const fake = fakeTerminal();

    const session = runPlaySession(fake.terminal, startGame());
    typeKeys(fake.input, EXAMPLE5_SOLVING_KEYS);
    const { state } = await session;

    expect(state.status).toBe('solved');
    expectRestored(fake);
  });

  it('quits on q', async () => {
    const fake = fakeTerminal();

    const session = runPlaySession(fake.terminal, startGame());
    typeKeys(fake.input, ['q']);

    expect((await session).state.status).toBe('quit');
    expectRestored(fake);
  });

  it('quits on Ctrl+C and restores the terminal', async () => {
    const fake = fakeTerminal();

    const session = runPlaySession(fake.terminal, startGame());
    typeKeys(fake.input, ['ctrlC']);

    expect((await session).state.status).toBe('quit');
    expectRestored(fake);
  });

  it('redraws after every action that does something', async () => {
    const fake = fakeTerminal();

    const session = runPlaySession(fake.terminal, startGame());
    typeKeys(fake.input, ['space', 'q']);
    await session;

    const frames = fake.written.filter((text) => text.includes('Time 0:00'));
    expect(frames).toHaveLength(3);
  });

  it('restores the terminal and rejects when drawing throws', async () => {
    const fake = fakeTerminal({
      onWrite: (text, writeCount) => {
        if (writeCount === 2 && text.includes('Time')) {
          throw new Error('the terminal broke');
        }
      },
    });

    const session = runPlaySession(fake.terminal, startGame());
    typeKeys(fake.input, ['space']);

    await expect(session).rejects.toThrow('the terminal broke');
    expectRestored(fake);
  });

  it('restores the terminal when the process exits mid-game, and only once', async () => {
    const fake = fakeTerminal();
    const restoreWrite = `${SHOW_CURSOR}${LEAVE_SCREEN}`;

    const session = runPlaySession(fake.terminal, startGame());
    process.emit('exit', 0);
    const restoredOnExit = fake.written.includes(restoreWrite);
    process.emit('SIGTERM');
    await session;

    expect(restoredOnExit).toBe(true);
    expect(fake.written.filter((text) => text === restoreWrite)).toHaveLength(1);
  });

  it('quits on SIGTERM', async () => {
    const fake = fakeTerminal();

    const session = runPlaySession(fake.terminal, startGame());
    process.emit('SIGTERM');

    expect((await session).state.status).toBe('quit');
    expectRestored(fake);
  });
});

describe('playGame', () => {
  it('prints "Solved in m:ss" and exits 0 on a win', async () => {
    const fake = fakeTerminal({ tickMs: 65_000 });
    const reports: string[] = [];

    const game = playGame(
      fake.terminal,
      { puzzle: example5Puzzle(), solution: EXAMPLE5_SOLUTION },
      (text) => reports.push(text),
    );
    typeKeys(fake.input, EXAMPLE5_SOLVING_KEYS);

    expect(await game).toBe(0);
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatch(/^Solved in \d+:\d\d$/u);
  });

  it('prints the share code and exits 0 on quit', async () => {
    const fake = fakeTerminal();
    const reports: string[] = [];

    const game = playGame(fake.terminal, { puzzle: example5Puzzle(), solution: null }, (text) =>
      reports.push(text),
    );
    typeKeys(fake.input, ['q']);

    expect(await game).toBe(0);
    expect(reports).toEqual([EXAMPLE5_CODE]);
  });
});

describe('isColorEnabled', () => {
  it.each([
    [{}, true],
    [{ NO_COLOR: '' }, true],
    [{ NO_COLOR: '1' }, false],
  ])('for %j is %s', (env, expected) => {
    expect(isColorEnabled(env)).toBe(expected);
  });
});
