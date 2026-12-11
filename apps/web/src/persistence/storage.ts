/**
 * localStorage adapter (PLAN §6.7). The only module that touches `localStorage`.
 * Nothing here throws: corrupt or unavailable storage falls back to defaults.
 */

export const SETTINGS_KEY = 'bp:v1:settings';
export const GAMES_INDEX_KEY = 'bp:v1:games-index';
export const DAILY_KEY = 'bp:v1:daily';
export const SCHEMA_KEY = 'bp:schema';
/** Set when the player dismisses the first-run card above the daily (BP-34). */
export const INTRO_DISMISSED_KEY = 'bp:v1:intro-dismissed';
/** Set when the player taps "Not now" on the install reminder above the daily. */
export const INSTALL_REMINDER_DISMISSED_KEY = 'bp:v1:install-reminder-dismissed';
const GAME_KEY_PREFIX = 'bp:v1:game:';
const APP_KEY_PREFIX = 'bp:';

/** How many saved games are kept before the oldest is evicted. */
export const MAX_GAMES = 30;

/** One entry of the games LRU list. */
export interface GameIndexEntry {
  key: string;
  savedAt: number;
  completed: boolean;
}

/** A schema migration. Migration `i` upgrades schema `i` to `i + 1`. */
export type Migration = (storage: Storage) => void;

const warnedKeys = new Set<string>();

function warnOnce(key: string, message: string): void {
  if (warnedKeys.has(key)) {
    return;
  }
  warnedKeys.add(key);
  console.warn(`[storage] ${key}: ${message}`);
}

function getStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isQuotaError(error: unknown): boolean {
  return error instanceof Error && error.name === 'QuotaExceededError';
}

/** The storage key of a saved game. */
export function gameKey(puzzleKey: string): string {
  return `${GAME_KEY_PREFIX}${puzzleKey}`;
}

/**
 * Reads and validates a stored value.
 * @returns the stored value, or `fallback` if it is missing, corrupt or fails `validate`.
 */
export function load<T>(key: string, fallback: T, validate: (value: unknown) => value is T): T {
  const storage = getStorage();
  const raw = storage?.getItem(key) ?? null;
  if (raw === null) {
    return fallback;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (validate(parsed)) {
      return parsed;
    }
    warnOnce(key, 'stored value has an unexpected shape; using the default');
  } catch {
    warnOnce(key, 'stored value is not valid JSON; using the default');
  }
  return fallback;
}

/**
 * Writes a value as JSON. On `QuotaExceededError` it evicts one LRU game and retries once.
 * @returns `false` if the value could not be stored.
 */
export function save(key: string, value: unknown): boolean {
  const storage = getStorage();
  if (storage === null) {
    return false;
  }
  const json = JSON.stringify(value);
  try {
    storage.setItem(key, json);
    return true;
  } catch (error) {
    if (!isQuotaError(error)) {
      warnOnce(key, 'could not write to storage');
      return false;
    }
  }
  evictOneGame(storage);
  try {
    storage.setItem(key, json);
    return true;
  } catch {
    warnOnce(key, 'storage is full; the value was not saved');
    return false;
  }
}

/** Deletes one key. */
export function remove(key: string): void {
  try {
    getStorage()?.removeItem(key);
  } catch {
    warnOnce(key, 'could not remove from storage');
  }
}

/** Deletes every `bp:*` key and leaves other keys alone. */
export function clearAll(): void {
  const storage = getStorage();
  if (storage === null) {
    return;
  }
  const appKeys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key?.startsWith(APP_KEY_PREFIX)) {
      appKeys.push(key);
    }
  }
  for (const key of appKeys) {
    storage.removeItem(key);
  }
}

/** Whether any `bp:*` key exists, i.e. the app has been used in this browser before. */
export function hasAppData(): boolean {
  const storage = getStorage();
  if (storage === null) {
    return false;
  }
  for (let i = 0; i < storage.length; i++) {
    if (storage.key(i)?.startsWith(APP_KEY_PREFIX)) {
      return true;
    }
  }
  return false;
}

/**
 * Runs the migrations that have not run yet, then records the new schema number.
 * Calling it again with the same list does nothing.
 */
export function migrate(migrations: Migration[]): void {
  const storage = getStorage();
  if (storage === null) {
    return;
  }
  const current = load(SCHEMA_KEY, 0, (value): value is number => Number.isInteger(value));
  for (const migration of migrations.slice(current)) {
    migration(storage);
  }
  if (migrations.length > current) {
    save(SCHEMA_KEY, migrations.length);
  }
}

function isGameIndex(value: unknown): value is GameIndexEntry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (entry: unknown) =>
        typeof entry === 'object' &&
        entry !== null &&
        'key' in entry &&
        typeof entry.key === 'string' &&
        'savedAt' in entry &&
        typeof entry.savedAt === 'number' &&
        'completed' in entry &&
        typeof entry.completed === 'boolean',
    )
  );
}

/** Reads the games LRU list. */
export function loadGamesIndex(): GameIndexEntry[] {
  return load(GAMES_INDEX_KEY, [], isGameIndex);
}

/** The entry to evict first: the oldest completed game, else the oldest game overall. */
function pickEvictionVictim(index: GameIndexEntry[]): GameIndexEntry | undefined {
  const byAge = [...index].sort((a, b) => a.savedAt - b.savedAt);
  return byAge.find((entry) => entry.completed) ?? byAge[0];
}

function evictOneGame(storage: Storage): void {
  const raw = storage.getItem(GAMES_INDEX_KEY);
  if (raw === null) {
    return;
  }
  const index = loadGamesIndex();
  const victim = pickEvictionVictim(index);
  if (victim === undefined) {
    return;
  }
  storage.removeItem(gameKey(victim.key));
  storage.setItem(
    GAMES_INDEX_KEY,
    JSON.stringify(index.filter((entry) => entry.key !== victim.key)),
  );
}

/**
 * Saves a game and records it in the LRU list, evicting games beyond {@link MAX_GAMES}.
 * @param puzzleKey `daily-YYYY-MM-DD` or the share code.
 */
export function saveGame(puzzleKey: string, value: unknown, completed: boolean): boolean {
  const entry: GameIndexEntry = { key: puzzleKey, savedAt: Date.now(), completed };
  const index = loadGamesIndex().filter((existing) => existing.key !== puzzleKey);
  index.push(entry);
  while (index.length > MAX_GAMES) {
    const victim = pickEvictionVictim(index.filter((existing) => existing.key !== puzzleKey));
    if (victim === undefined) {
      break;
    }
    remove(gameKey(victim.key));
    index.splice(index.indexOf(victim), 1);
  }
  const saved = save(gameKey(puzzleKey), value);
  if (saved) {
    save(GAMES_INDEX_KEY, index);
  }
  return saved;
}
