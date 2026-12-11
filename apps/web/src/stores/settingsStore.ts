import { defineStore } from 'pinia';
import { reactive, watch } from 'vue';

import type { Tier } from '@game/engine';

import { SETTINGS_KEY, load, save } from '../persistence/storage';
import { DEFAULT_THEME_ID, isThemeId } from '../themes/registry';
import type { ThemeId } from '../themes/registry';

export type InputMode = 'tool' | 'cycle';
export type ReducedMotion = 'system' | 'on' | 'off';

/** User preferences, persisted to `bp:v1:settings`. */
export interface Settings {
  themeId: ThemeId;
  inputMode: InputMode;
  sound: boolean;
  reducedMotion: ReducedMotion;
  showTimer: boolean;
  /** Faint grid lines across the board. */
  showGrid: boolean;
  /** A dark outline round every standing piece. */
  pieceOutlines: boolean;
  /**
   * Whether clues show how far each line is from its number. Off is a harder game: clues show
   * only the number and the player ticks lines by hand (PLAN §6.3).
   */
  clueProgress: boolean;
  /** Size last chosen on the New puzzle panel. */
  lastSize: number;
  /** Difficulty last chosen on the New puzzle panel. */
  lastTier: Tier;
}

/** Smallest and largest board size free play offers (PLAN §6.2). */
export const MIN_SIZE = 5;
export const MAX_SIZE = 12;

/** Every difficulty, easiest first. */
export const TIERS: readonly Tier[] = ['easy', 'medium', 'hard', 'expert'];

/** Whether `value` is a difficulty the engine knows. */
export function isTier(value: unknown): value is Tier {
  return TIERS.some((tier) => tier === value);
}

function isSize(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= MIN_SIZE && (value as number) <= MAX_SIZE;
}

/** Settings used on first run and whenever stored settings are unusable. */
export const DEFAULT_SETTINGS: Settings = {
  themeId: DEFAULT_THEME_ID,
  inputMode: 'tool',
  sound: false,
  reducedMotion: 'system',
  showTimer: true,
  showGrid: true,
  pieceOutlines: false,
  clueProgress: true,
  lastSize: 6,
  lastTier: 'easy',
};

/** The stored shape: settings added after the first release may be missing and get defaults. */
type StoredSettings = Omit<
  Settings,
  'showGrid' | 'pieceOutlines' | 'clueProgress' | 'lastSize' | 'lastTier'
> &
  Partial<Settings>;

function isSettings(value: unknown): value is StoredSettings {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    isThemeId(candidate.themeId) &&
    (candidate.inputMode === 'tool' || candidate.inputMode === 'cycle') &&
    typeof candidate.sound === 'boolean' &&
    (candidate.reducedMotion === 'system' ||
      candidate.reducedMotion === 'on' ||
      candidate.reducedMotion === 'off') &&
    typeof candidate.showTimer === 'boolean' &&
    (candidate.showGrid === undefined || typeof candidate.showGrid === 'boolean') &&
    (candidate.pieceOutlines === undefined || typeof candidate.pieceOutlines === 'boolean') &&
    (candidate.clueProgress === undefined || typeof candidate.clueProgress === 'boolean') &&
    (candidate.lastSize === undefined || isSize(candidate.lastSize)) &&
    (candidate.lastTier === undefined || isTier(candidate.lastTier))
  );
}

export const useSettingsStore = defineStore('settings', () => {
  const settings = reactive<Settings>({
    ...DEFAULT_SETTINGS,
    ...load<StoredSettings>(SETTINGS_KEY, DEFAULT_SETTINGS, isSettings),
  });

  watch(settings, () => save(SETTINGS_KEY, { ...settings }), { deep: true, flush: 'sync' });

  function reset(): void {
    Object.assign(settings, DEFAULT_SETTINGS);
  }

  return { settings, reset };
});
