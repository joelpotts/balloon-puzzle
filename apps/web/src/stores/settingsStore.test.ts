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

  it('keeps older stored settings and fills in the new fields', () => {
    const { lastSize, lastTier, ...older } = DEFAULT_SETTINGS;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...older, showTimer: false }));

    expect(useSettingsStore().settings).toEqual({
      ...DEFAULT_SETTINGS,
      showTimer: false,
    });
    expect([lastSize, lastTier]).toEqual([6, 'easy']);
  });

  it('falls back to the defaults when the stored size is out of range', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...DEFAULT_SETTINGS, lastSize: 99 }));

    expect(useSettingsStore().settings).toEqual(DEFAULT_SETTINGS);
  });

  it('falls back to the defaults when stored settings are corrupt', () => {
    localStorage.setItem(SETTINGS_KEY, '{"themeId": 3');

    expect(useSettingsStore().settings).toEqual(DEFAULT_SETTINGS);
  });
});
