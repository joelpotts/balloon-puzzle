import { defineStore } from 'pinia';
import { reactive, watch } from 'vue';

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
}

/** Settings used on first run and whenever stored settings are unusable. */
export const DEFAULT_SETTINGS: Settings = {
  themeId: DEFAULT_THEME_ID,
  inputMode: 'tool',
  sound: false,
  reducedMotion: 'system',
  showTimer: true,
};

function isSettings(value: unknown): value is Settings {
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
    typeof candidate.showTimer === 'boolean'
  );
}

export const useSettingsStore = defineStore('settings', () => {
  const settings = reactive<Settings>({
    ...load(SETTINGS_KEY, DEFAULT_SETTINGS, isSettings),
  });

  watch(settings, () => save(SETTINGS_KEY, { ...settings }), { deep: true, flush: 'sync' });

  function reset(): void {
    Object.assign(settings, DEFAULT_SETTINGS);
  }

  return { settings, reset };
});
