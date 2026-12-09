import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SETTINGS_KEY } from '../persistence/storage';
import { DEFAULT_SETTINGS, useSettingsStore } from './settingsStore';

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  setActivePinia(createPinia());
});

describe('useSettingsStore', () => {
  it('starts with the defaults', () => {
    expect(useSettingsStore().settings).toEqual(DEFAULT_SETTINGS);
  });

  it('persists a change to bp:v1:settings immediately', () => {
    useSettingsStore().settings.showTimer = false;

    const stored: unknown = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null');
    expect(stored).toEqual({ ...DEFAULT_SETTINGS, showTimer: false });
  });

  it('falls back to the defaults when stored settings are corrupt', () => {
    localStorage.setItem(SETTINGS_KEY, '{"themeId": 3');

    expect(useSettingsStore().settings).toEqual(DEFAULT_SETTINGS);
  });
});
