import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Mark } from '@game/engine';
import type { Grade } from '@game/engine';
import type { EngineClient } from '../engine/useEngineWorker';

import { EXAMPLE5_CODE, boardFromCode, marksFromDigits } from '../components/board/testHelpers';
import { encodeMarks } from '../persistence/gameSave';
import { gameKey, loadGamesIndex } from '../persistence/storage';
import { nonUniqueCode } from '../engine/testPuzzles';
import { SAVE_DEBOUNCE_MS, useGameStore, useTutorialGameStore } from './gameStore';
import { useSettingsStore } from './settingsStore';

const engine = vi.hoisted(() => ({ client: null as EngineClient | null }));

vi.mock('../engine/useEngineWorker', () => ({
  useEngineWorker: () => engine.client,
}));

const board = boardFromCode(EXAMPLE5_CODE);
const SOURCE = { kind: 'code', code: EXAMPLE5_CODE } as const;
/** Pieces to remove to solve the example, A D F G I J L (solution keep = 01101001001011). */
const WINNING_PIECES = [0, 3, 5, 6, 8, 9, 11];

function requireClient(): EngineClient {
  if (engine.client === null) {
    throw new Error('test engine client is not set up');
  }
  return engine.client;
}

function newGame() {
  const game = useGameStore();
  game.load(SOURCE, board);
  return game;
}

function solve(game: ReturnType<typeof newGame>): void {
  for (const pieceId of WINNING_PIECES) {
    game.act(pieceId, 'primary');
  }
}

function storedGame(): Record<string, unknown> | null {
  const raw = localStorage.getItem(gameKey(EXAMPLE5_CODE));
  return raw === null ? null : (JSON.parse(raw) as Record<string, unknown>);
}

beforeEach(async () => {
  const { createInlineEngineClient } = await import('../engine/inlineEngine');
  engine.client = createInlineEngineClient();
  localStorage.clear();
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  setActivePinia(createPinia());
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useGameStore actions', () => {
  it('starts with every piece unknown and nothing to undo', () => {
    const game = newGame();

    expect(game.marks).toEqual(marksFromDigits('00000000000000'));
    expect(game.canUndo).toBe(false);
    expect(game.canRedo).toBe(false);
  });

  it('applies a primary action in tool mode', () => {
    const game = newGame();

    game.act(2, 'primary');

    expect(game.marks[2]).toBe(Mark.REMOVED);
  });

  it('applies a primary action as a cycle in cycle mode', () => {
    useSettingsStore().settings.inputMode = 'cycle';
    const game = newGame();

    game.act(2, 'primary');
    game.act(2, 'primary');

    expect(game.marks[2]).toBe(Mark.KEPT);
  });

  it('applies a secondary action as a keep toggle', () => {
    const game = newGame();

    game.act(2, 'secondary');
    expect(game.marks[2]).toBe(Mark.KEPT);
    game.act(2, 'secondary');

    expect(game.marks[2]).toBe(Mark.UNKNOWN);
  });

  it('ignores a piece id that does not exist', () => {
    const game = newGame();

    game.act(99, 'primary');

    expect(game.canUndo).toBe(false);
  });

  it('clears a piece back to unknown as one undoable move', () => {
    const game = newGame();
    game.act(0, 'secondary');

    game.clear(0);

    expect(game.marks[0]).toBe(Mark.UNKNOWN);
    game.undo();
    expect(game.marks[0]).toBe(Mark.KEPT);
  });

  it('does not record clearing a piece that is already unknown', () => {
    const game = newGame();

    game.clear(0);

    expect(game.canUndo).toBe(false);
  });

  it('undoes and redoes one action at a time', () => {
    const game = newGame();
    game.act(0, 'primary');
    game.act(1, 'secondary');

    game.undo();
    expect(game.marks).toEqual(marksFromDigits('10000000000000'));
    expect(game.canRedo).toBe(true);
    game.redo();

    expect(game.marks).toEqual(marksFromDigits('12000000000000'));
  });

  it('clears the redo stack when a new action is made', () => {
    const game = newGame();
    game.act(0, 'primary');
    game.undo();

    game.act(1, 'primary');

    expect(game.canRedo).toBe(false);
  });

  it('resets every mark as one undoable step', () => {
    const game = newGame();
    game.act(0, 'primary');
    game.act(1, 'secondary');
    game.act(3, 'primary');

    game.reset();
    expect(game.marks).toEqual(marksFromDigits('00000000000000'));
    game.undo();

    expect(game.marks).toEqual(marksFromDigits('12010000000000'));
  });

  it('does not record a reset of an empty board', () => {
    const game = newGame();

    game.reset();

    expect(game.canUndo).toBe(false);
  });
});

describe('useGameStore win', () => {
  it('is solved when every line has its target standing, without any kept marks', () => {
    const game = newGame();

    solve(game);

    expect(game.solved).toBe(true);
    expect(game.completedAt).not.toBeNull();
  });

  it('does not win while one piece is still missing', () => {
    const game = newGame();

    game.act(2, 'primary');

    expect(game.solved).toBe(false);
    expect(game.completedAt).toBeNull();
  });

  it('locks the board and disables undo after the win', () => {
    const game = newGame();
    solve(game);

    game.act(0, 'primary');
    game.undo();
    game.reset();

    expect(game.locked).toBe(true);
    expect(game.canUndo).toBe(false);
    expect(game.marks).toEqual(marksFromDigits('10010110110100'));
  });
});

describe('useGameStore analysis', () => {
  /** Lets the worker call and the store's continuation run (the timers are fake). */
  async function settle(): Promise<void> {
    for (let tick = 0; tick < 5; tick++) {
      await Promise.resolve();
    }
  }

  it('is pending until the worker has answered', () => {
    const game = newGame();

    expect(game.analysis.status).toBe('pending');
    expect(game.solution).toBeNull();
  });

  it('stores the solution and grade of a unique puzzle', async () => {
    const game = newGame();

    await settle();

    expect(game.analysis.status).toBe('unique');
    expect(game.analysis.grade?.tier).toBe('medium');
    expect(game.solution).toEqual([...'01101001001011'].map((digit) => digit === '1'));
  });

  it('stores no solution for a puzzle with several solutions', async () => {
    const game = useGameStore();

    game.load({ kind: 'code', code: nonUniqueCode() }, boardFromCode(nonUniqueCode()));
    await settle();

    expect(game.analysis.status).toBe('multiple');
    expect(game.solution).toBeNull();
  });

  it('reports a puzzle with no solution', async () => {
    const game = useGameStore();
    vi.spyOn(requireClient(), 'analyse').mockResolvedValue({ count: 0, exhausted: true });

    game.load(SOURCE, board);
    await settle();

    expect(game.analysis.status).toBe('none');
  });

  it('reports an unverified puzzle when the search is not exhausted', async () => {
    const game = useGameStore();
    vi.spyOn(requireClient(), 'analyse').mockResolvedValue({ count: 1, exhausted: false });

    game.load(SOURCE, board);
    await settle();

    expect(game.analysis.status).toBe('unverified');
    expect(game.solution).toBeNull();
  });

  it('reports an unverified puzzle when the worker fails', async () => {
    const game = useGameStore();
    vi.spyOn(requireClient(), 'analyse').mockRejectedValue(new Error('TIMEOUT'));

    game.load(SOURCE, board);
    await settle();

    expect(game.analysis.status).toBe('unverified');
  });

  it('drops the answer for a puzzle that was replaced meanwhile', async () => {
    const game = useGameStore();
    game.load(SOURCE, board);

    game.load({ kind: 'code', code: nonUniqueCode() }, boardFromCode(nonUniqueCode()));
    await settle();

    expect(game.analysis.status).toBe('multiple');
    expect(game.solution).toBeNull();
  });

  it('uses a known solution and grade without calling analyse', async () => {
    const analyse = vi.spyOn(requireClient(), 'analyse');
    const game = useGameStore();
    const grade = { tier: 'easy', score: 1 } as unknown as Grade;

    game.load(SOURCE, board, { known: { solution: '01101001001011', grade } });
    await settle();

    expect(analyse).not.toHaveBeenCalled();
    expect(game.analysis).toEqual({ status: 'unique', grade });
    expect(game.solution).toEqual([...'01101001001011'].map((digit) => digit === '1'));
  });

  it('uses an analysis handed off for the same code once, then analyses normally', async () => {
    const analyse = vi.spyOn(requireClient(), 'analyse');
    const game = useGameStore();
    const grade = { tier: 'easy', score: 1 } as unknown as Grade;

    game.handOffAnalysis(EXAMPLE5_CODE, { solution: '01101001001011', grade });
    game.load(SOURCE, board);
    expect(game.analysis.status).toBe('unique');
    game.load(SOURCE, board);
    await settle();

    expect(analyse).toHaveBeenCalledOnce();
  });

  it('needs no analysis for a daily whose solution is supplied', () => {
    const game = useGameStore();
    const solution = [...'01101001001011'].map((digit) => digit === '1');

    game.load({ kind: 'daily', date: '2026-12-09' }, board, { solution });

    expect(game.analysis.status).toBe('idle');
    expect(game.solution).toEqual(solution);
  });

  it('analyses a daily resumed from its save, where only the share code is known', async () => {
    const game = useGameStore();

    game.load({ kind: 'daily', date: '2026-12-09' }, board);
    await settle();

    expect(game.analysis.status).toBe('unique');
    expect(game.solution).toEqual([...'01101001001011'].map((digit) => digit === '1'));
  });
});

describe('useGameStore autosave', () => {
  it("stores a daily's share code in its save, and no code for free play", () => {
    const daily = useGameStore();
    daily.load({ kind: 'daily', date: '2026-12-09' }, board);
    daily.act(0, 'primary');
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);
    const savedDaily: unknown = JSON.parse(localStorage.getItem(gameKey('daily-2026-12-09')) ?? '');
    const free = newGame();
    free.act(0, 'primary');
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);

    expect(savedDaily).toMatchObject({ code: EXAMPLE5_CODE });
    expect(storedGame()).not.toHaveProperty('code');
  });

  it('still restores a daily save that has no share code (saved before BP-40)', () => {
    const before = useGameStore();
    before.load({ kind: 'daily', date: '2026-12-09' }, board);
    before.act(0, 'primary');
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);
    const key = gameKey('daily-2026-12-09');
    const saved = JSON.parse(localStorage.getItem(key) ?? '') as Record<string, unknown>;
    Reflect.deleteProperty(saved, 'code');
    localStorage.setItem(key, JSON.stringify(saved));
    setActivePinia(createPinia());

    const after = useGameStore();
    after.load({ kind: 'daily', date: '2026-12-09' }, board);

    expect(after.marks[0]).toBe(Mark.REMOVED);
  });

  it('writes the game 300 ms after the last change and not before', () => {
    const game = newGame();

    game.act(0, 'primary');
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS - 1);
    expect(storedGame()).toBeNull();
    vi.advanceTimersByTime(1);

    expect(storedGame()?.marks).toBe('10000000000000');
  });

  it('restarts the wait on every change', () => {
    const game = newGame();

    game.act(0, 'primary');
    vi.advanceTimersByTime(200);
    game.act(1, 'primary');
    vi.advanceTimersByTime(200);
    expect(storedGame()).toBeNull();
    vi.advanceTimersByTime(100);

    expect(storedGame()?.marks).toBe('11000000000000');
  });

  it('saves at once when the page becomes hidden', () => {
    const game = newGame();
    game.act(0, 'primary');
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');

    document.dispatchEvent(new Event('visibilitychange'));

    expect(storedGame()?.marks).toBe('10000000000000');
  });

  it('does not save when the page becomes visible', () => {
    const game = newGame();
    game.act(0, 'primary');
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');

    document.dispatchEvent(new Event('visibilitychange'));

    expect(storedGame()).toBeNull();
  });

  it('saves at once on pagehide', () => {
    const game = newGame();
    game.act(0, 'primary');

    window.dispatchEvent(new Event('pagehide'));

    expect(storedGame()?.marks).toBe('10000000000000');
  });

  it('saves at once when the puzzle is won', () => {
    const game = newGame();

    solve(game);

    expect(storedGame()?.completedAt).toBe(game.completedAt);
    expect(loadGamesIndex()).toMatchObject([{ key: EXAMPLE5_CODE, completed: true }]);
  });

  it('restores marks, history and counters in a new session', () => {
    const first = newGame();
    first.act(0, 'primary');
    first.act(1, 'secondary');
    first.undo();
    first.flushSave();

    setActivePinia(createPinia());
    const second = newGame();

    expect(second.marks).toEqual(marksFromDigits('10000000000000'));
    expect(second.canUndo).toBe(true);
    expect(second.canRedo).toBe(true);
  });

  it('restores a won game as locked', () => {
    solve(newGame());

    setActivePinia(createPinia());
    const game = newGame();

    expect(game.locked).toBe(true);
    expect(game.solved).toBe(true);
  });

  it.each([
    ['not JSON', '{"marks": '],
    ['marks of the wrong length', JSON.stringify(validSave({ marks: '100' }))],
    ['marks with a bad digit', JSON.stringify(validSave({ marks: '10000000000003' }))],
    ['a history that names a missing piece', JSON.stringify(validSave({ history: badHistory() }))],
    ['a negative time', JSON.stringify(validSave({ elapsedMs: -1 }))],
    [
      'a past batch that does not match the marks',
      JSON.stringify(validSave({ marks: '00000000000000' })),
    ],
    [
      'a future batch that does not match the marks',
      JSON.stringify(
        validSave({
          history: {
            past: [[{ piece: 0, from: 0, to: 1 }]],
            future: [[{ piece: 3, from: 1, to: 2 }]],
          },
        }),
      ),
    ],
  ])('ignores a save with %s', (_name, raw) => {
    localStorage.setItem(gameKey(EXAMPLE5_CODE), raw);

    const game = newGame();

    expect(game.marks).toEqual(marksFromDigits('00000000000000'));
    expect(game.canUndo).toBe(false);
  });

  it('accepts a well-formed save', () => {
    localStorage.setItem(gameKey(EXAMPLE5_CODE), JSON.stringify(validSave({})));

    const game = newGame();

    expect(encodeMarks(game.marks)).toBe('10000000000000');
  });
});

function badHistory() {
  return { past: [[{ piece: 50, from: 0, to: 1 }]], future: [] };
}

function validSave(overrides: Record<string, unknown>) {
  return {
    marks: '10000000000000',
    history: { past: [[{ piece: 0, from: 0, to: 1 }]], future: [] },
    elapsedMs: 5,
    hintsUsed: 0,
    checksUsed: 0,
    savedAt: 1,
    ...overrides,
  };
}

describe('useTutorialGameStore', () => {
  it('plays a puzzle without writing a saved game or the games index', () => {
    const tutorial = useTutorialGameStore();
    tutorial.load(SOURCE, board);

    solve(tutorial);
    tutorial.flushSave();
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS * 2);

    expect(tutorial.solved).toBe(true);
    expect(localStorage.length).toBe(0);
  });

  it('does not restore a game the play store saved for the same code', () => {
    const game = newGame();
    game.act(0, 'primary');
    game.flushSave();
    const tutorial = useTutorialGameStore();

    tutorial.load(SOURCE, board);

    expect(tutorial.marks).toEqual(marksFromDigits('00000000000000'));
    expect(tutorial.analysis.status).toBe('idle');
  });

  it('keeps the play store separate from the tutorial store', () => {
    const game = newGame();
    const tutorial = useTutorialGameStore();
    tutorial.load(SOURCE, board);

    tutorial.act(0, 'primary');

    expect(game.marks[0]).toBe(Mark.UNKNOWN);
  });

  it('reads a click as remove or keep whatever the input mode setting is', () => {
    useSettingsStore().settings.inputMode = 'cycle';
    const tutorial = useTutorialGameStore();
    tutorial.load(SOURCE, board);

    tutorial.act(0, 'primary');
    tutorial.act(1, 'secondary');

    expect(tutorial.marks[0]).toBe(Mark.REMOVED);
    expect(tutorial.marks[1]).toBe(Mark.KEPT);
  });
});

describe('useGameStore line ticks', () => {
  it('ticks and unticks a line, keeping the ids sorted', () => {
    const game = newGame();

    game.toggleLineTick(7);
    game.toggleLineTick(2);
    const ticked = [...game.lineTicks];
    game.toggleLineTick(7);

    expect(ticked).toEqual([2, 7]);
    expect(game.lineTicks).toEqual([2]);
  });

  it('ignores a line id the board does not have', () => {
    const game = newGame();

    game.toggleLineTick(10);
    game.toggleLineTick(-1);
    game.toggleLineTick(1.5);

    expect(game.lineTicks).toEqual([]);
  });

  it('does not put a tick in the undo history', () => {
    const game = newGame();

    game.toggleLineTick(0);

    expect(game.canUndo).toBe(false);
  });

  it('clears the ticks on reset, even with no marks, and the reset button is then available', () => {
    const game = newGame();
    game.toggleLineTick(3);

    const couldReset = game.canReset;
    game.reset();

    expect(couldReset).toBe(true);
    expect(game.lineTicks).toEqual([]);
  });

  it('ignores ticks once the puzzle is solved', () => {
    const game = newGame();
    solve(game);

    game.toggleLineTick(0);

    expect(game.lineTicks).toEqual([]);
  });

  it('saves the ticks and restores them in a new session', () => {
    const first = newGame();
    first.toggleLineTick(4);
    first.toggleLineTick(1);
    first.flushSave();

    setActivePinia(createPinia());
    const second = newGame();

    expect(storedGame()?.lineTicks).toEqual([1, 4]);
    expect(second.lineTicks).toEqual([1, 4]);
  });

  it('starts with no ticks for a save from before ticks existed', () => {
    const first = newGame();
    first.act(0, 'primary');
    first.flushSave();

    setActivePinia(createPinia());
    const second = newGame();

    expect(storedGame()).not.toHaveProperty('lineTicks');
    expect(second.lineTicks).toEqual([]);
    expect(second.marks[0]).toBe(Mark.REMOVED);
  });

  it.each([
    ['not a list', 'x'],
    ['an id past the last line', [1, 10]],
    ['a negative id', [-1]],
    ['a fraction', [0.5]],
    ['text', ['1']],
  ])('drops ticks that are %s but keeps the rest of the save', (_name, bad) => {
    const first = newGame();
    first.act(0, 'primary');
    first.flushSave();
    localStorage.setItem(
      gameKey(EXAMPLE5_CODE),
      JSON.stringify({ ...storedGame(), lineTicks: bad }),
    );

    setActivePinia(createPinia());
    const second = newGame();

    expect(second.lineTicks).toEqual([]);
    expect(second.marks[0]).toBe(Mark.REMOVED);
  });

  it('starts a different puzzle without the ticks of the previous one', () => {
    const game = newGame();
    game.toggleLineTick(0);

    game.load({ kind: 'code', code: 'other' }, board);

    expect(game.lineTicks).toEqual([]);
  });
});
