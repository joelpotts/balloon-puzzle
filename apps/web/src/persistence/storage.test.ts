import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  GAMES_INDEX_KEY,
  MAX_GAMES,
  SCHEMA_KEY,
  clearAll,
  gameKey,
  hasAppData,
  load,
  loadGamesIndex,
  migrate,
  save,
  saveGame,
} from './storage';
import type { GameIndexEntry } from './storage';

const isNumber = (value: unknown): value is number => typeof value === 'number';

function seedIndex(entries: GameIndexEntry[]): void {
  for (const entry of entries) {
    localStorage.setItem(gameKey(entry.key), '{}');
  }
  localStorage.setItem(GAMES_INDEX_KEY, JSON.stringify(entries));
}

/** In-memory Storage whose next `setItem` calls can be made to fail with a quota error. */
class MemoryStorage implements Storage {
  failingWrites = 0;
  private readonly items = new Map<string, string>();

  get length(): number {
    return this.items.size;
  }

  clear(): void {
    this.items.clear();
  }

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.items.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }

  setItem(key: string, value: string): void {
    if (this.failingWrites > 0) {
      this.failingWrites--;
      throw new DOMException('full', 'QuotaExceededError');
    }
    this.items.set(key, value);
  }
}

let memory: MemoryStorage;

beforeEach(() => {
  memory = new MemoryStorage();
  vi.stubGlobal('localStorage', memory);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('load', () => {
  it('returns the fallback and warns for corrupt JSON', () => {
    localStorage.setItem('bp:v1:corrupt', '{not json');

    const value = load('bp:v1:corrupt', 7, isNumber);

    expect(value).toBe(7);
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it('warns only once per key', () => {
    localStorage.setItem('bp:v1:once', '{not json');

    load('bp:v1:once', 0, isNumber);
    load('bp:v1:once', 0, isNumber);

    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it('returns the fallback when validation fails', () => {
    localStorage.setItem('bp:v1:shape', '"text"');

    expect(load('bp:v1:shape', 3, isNumber)).toBe(3);
  });

  it('returns the stored value when it is valid', () => {
    save('bp:v1:ok', 42);

    expect(load('bp:v1:ok', 0, isNumber)).toBe(42);
  });
});

describe('saveGame', () => {
  it('caps the LRU list at the maximum and evicts the oldest game', () => {
    for (let i = 0; i < MAX_GAMES + 1; i++) {
      vi.spyOn(Date, 'now').mockReturnValue(1000 + i);
      saveGame(`game${i}`, { i }, false);
    }

    const keys = loadGamesIndex().map((entry) => entry.key);

    expect(keys).toHaveLength(MAX_GAMES);
    expect(keys).not.toContain('game0');
    expect(localStorage.getItem(gameKey('game0'))).toBeNull();
  });

  it('evicts the oldest completed game before an older unfinished one', () => {
    seedIndex(
      Array.from({ length: MAX_GAMES }, (_, i) => ({
        key: `game${i}`,
        savedAt: i,
        completed: i === 5 || i === 9,
      })),
    );

    saveGame('fresh', {}, false);

    const keys = loadGamesIndex().map((entry) => entry.key);
    expect(keys).not.toContain('game5');
    expect(keys).toContain('game0');
    expect(keys).toContain('game9');
    expect(keys).toContain('fresh');
  });

  it('evicts the oldest overall when no game is completed', () => {
    seedIndex(
      Array.from({ length: MAX_GAMES }, (_, i) => ({
        key: `game${i}`,
        savedAt: i,
        completed: false,
      })),
    );

    saveGame('fresh', {}, false);

    expect(loadGamesIndex().map((entry) => entry.key)).not.toContain('game0');
  });
});

describe('save', () => {
  it('evicts one LRU game on quota errors and retries once', () => {
    seedIndex([
      { key: 'old-done', savedAt: 1, completed: true },
      { key: 'older-open', savedAt: 0, completed: false },
    ]);
    memory.failingWrites = 1;

    const saved = save('bp:v1:settings', { a: 1 });

    expect(saved).toBe(true);
    expect(localStorage.getItem(gameKey('old-done'))).toBeNull();
    expect(localStorage.getItem(gameKey('older-open'))).not.toBeNull();
    expect(loadGamesIndex().map((entry) => entry.key)).toEqual(['older-open']);
  });

  it('gives up without throwing when the retry also fails', () => {
    memory.failingWrites = 2;

    expect(save('bp:v1:settings', {})).toBe(false);
  });
});

describe('clearAll', () => {
  it('removes bp: keys and leaves other keys alone', () => {
    localStorage.setItem('bp:v1:settings', '{}');
    localStorage.setItem('bp:schema', '1');
    localStorage.setItem('other:key', 'keep');

    clearAll();

    expect(localStorage.getItem('bp:v1:settings')).toBeNull();
    expect(localStorage.getItem('bp:schema')).toBeNull();
    expect(localStorage.getItem('other:key')).toBe('keep');
  });
});

describe('migrate', () => {
  it('runs each migration once, even when called again', () => {
    const first = vi.fn();
    const second = vi.fn();

    migrate([first]);
    migrate([first, second]);
    migrate([first, second]);

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(SCHEMA_KEY)).toBe('2');
  });
});

describe('hasAppData', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('is false when no bp key exists, even if keys of other apps do', () => {
    localStorage.setItem('other:key', '1');

    expect(hasAppData()).toBe(false);
  });

  it('is true once any bp key exists', () => {
    localStorage.setItem(SCHEMA_KEY, '1');

    expect(hasAppData()).toBe(true);
  });
});
