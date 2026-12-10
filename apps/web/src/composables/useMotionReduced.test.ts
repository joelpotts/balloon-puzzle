import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope } from 'vue';

import { useSettingsStore } from '../stores/settingsStore';
import { useMotionReduced } from './useMotionReduced';

type QueryListener = (event: { matches: boolean }) => void;

function stubMatchMedia(matches: boolean): QueryListener[] {
  const listeners: QueryListener[] = [];
  vi.stubGlobal('matchMedia', () => ({
    matches,
    addEventListener: (_type: string, listener: QueryListener) => listeners.push(listener),
    removeEventListener: vi.fn(),
  }));
  return listeners;
}

beforeEach(() => {
  localStorage.clear();
  setActivePinia(createPinia());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useMotionReduced', () => {
  it('follows the system preference when the setting is "system"', () => {
    stubMatchMedia(true);

    expect(effectScope().run(useMotionReduced)?.value).toBe(true);
  });

  it('is on when the setting is "on", whatever the system says', () => {
    stubMatchMedia(false);
    useSettingsStore().settings.reducedMotion = 'on';

    expect(effectScope().run(useMotionReduced)?.value).toBe(true);
  });

  it('is off when the setting is "off", whatever the system says', () => {
    stubMatchMedia(true);
    useSettingsStore().settings.reducedMotion = 'off';

    expect(effectScope().run(useMotionReduced)?.value).toBe(false);
  });

  it('reacts to a change of the system preference', () => {
    const listeners = stubMatchMedia(false);
    const isReduced = effectScope().run(useMotionReduced);

    listeners.forEach((listener) => listener({ matches: true }));

    expect(isReduced?.value).toBe(true);
  });
});
