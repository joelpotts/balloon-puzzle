import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { effectScope, nextTick } from 'vue';

import { useSettingsStore } from '../stores/settingsStore';
import { MOTION_ATTRIBUTE, useMotionAttribute } from './useMotionAttribute';

let root: HTMLElement;

beforeEach(() => {
  localStorage.clear();
  setActivePinia(createPinia());
  root = document.createElement('div');
});

describe('useMotionAttribute', () => {
  it.each([
    ['system', 'system'],
    ['on', 'reduced'],
    ['off', 'full'],
  ] as const)('sets the %s setting as %s on the root', (setting, expected) => {
    useSettingsStore().settings.reducedMotion = setting;

    effectScope().run(() => useMotionAttribute(root));

    expect(root.getAttribute(MOTION_ATTRIBUTE)).toBe(expected);
  });

  it('follows a change of the setting', async () => {
    const store = useSettingsStore();
    effectScope().run(() => useMotionAttribute(root));

    store.settings.reducedMotion = 'on';
    await nextTick();

    expect(root.getAttribute(MOTION_ATTRIBUTE)).toBe('reduced');
  });
});
