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

  it('fills in the board display settings for settings saved without them', () => {
    const { showGrid, pieceOutlines, ...older } = DEFAULT_SETTINGS;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...older, sound: true }));

    expect(useSettingsStore().settings).toEqual({ ...DEFAULT_SETTINGS, sound: true });
    expect([showGrid, pieceOutlines]).toEqual([true, false]);
  });

  it('keeps stored board display settings', () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ ...DEFAULT_SETTINGS, showGrid: false, pieceOutlines: true }),
    );

    const { settings } = useSettingsStore();

    expect([settings.showGrid, settings.pieceOutlines]).toEqual([false, true]);
  });

  it('turns clue progress on for settings saved without it', () => {
    const { clueProgress, ...older } = DEFAULT_SETTINGS;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(older));

    expect(useSettingsStore().settings.clueProgress).toBe(true);
    expect(clueProgress).toBe(true);
  });

  it('keeps a stored clue progress of false', () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ ...DEFAULT_SETTINGS, clueProgress: false }),
    );

    expect(useSettingsStore().settings.clueProgress).toBe(false);
  });

  it.each([{ showGrid: 'no' }, { pieceOutlines: 1 }, { clueProgress: 'off' }])(
    'falls back to the defaults for a corrupt board display setting %j',
    (corrupt) => {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...DEFAULT_SETTINGS, ...corrupt }));

      expect(useSettingsStore().settings).toEqual(DEFAULT_SETTINGS);
    },
  );

  it('falls back to the defaults when the stored size is out of range', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...DEFAULT_SETTINGS, lastSize: 99 }));

    expect(useSettingsStore().settings).toEqual(DEFAULT_SETTINGS);
  });

  it('falls back to the defaults when stored settings are corrupt', () => {
    localStorage.setItem(SETTINGS_KEY, '{"themeId": 3');

    expect(useSettingsStore().settings).toEqual(DEFAULT_SETTINGS);
  });
});
