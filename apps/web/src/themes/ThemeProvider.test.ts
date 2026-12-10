import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { useTheme } from '../composables/useTheme';
import { useSettingsStore } from '../stores/settingsStore';
import ThemeProvider from './ThemeProvider.vue';
import type { Theme } from './types';

const themes = vi.hoisted(() => {
  const base = {
    PieceSkin: {},
    palette: [],
    removeAnimationMs: 0,
    shareGlyphs: { solved: 'a', unsolved: 'b', hint: 'c' },
  };
  const strings = { piece: 'p', pieces: 'ps', remove: 'r', removed: 'rd', keep: 'k', kept: 'kd' };
  return {
    balloons: {
      ...base,
      id: 'balloons',
      name: 'Balloons',
      strings: { ...strings, appTitle: 'Balloons app' },
      tokens: { '--board-bg': 'red', '--only-balloons': '1px', '--color-accent': 'pink' },
    },
    other: {
      ...base,
      id: 'other',
      name: 'Other',
      strings: { ...strings, appTitle: 'Other app' },
      tokens: { '--board-bg': 'blue', '--color-accent': 'teal' },
    },
  };
});

vi.mock('./registry', () => ({
  DEFAULT_THEME_ID: 'balloons',
  isThemeId: (value: unknown) => value === 'balloons' || value === 'other',
  loadTheme: (id: 'balloons' | 'other') => Promise.resolve(themes[id] as unknown as Theme),
}));

const TitleProbe = defineComponent({
  setup() {
    const { strings } = useTheme();
    return () => h('p', { 'data-testid': 'title' }, strings.value.appTitle);
  },
});

function rootVar(name: string): string {
  return document.documentElement.style.getPropertyValue(name);
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('style');
  setActivePinia(createPinia());
});

describe('ThemeProvider', () => {
  it('applies the theme tokens as CSS variables on the root element', async () => {
    mount(ThemeProvider, { slots: { default: () => h(TitleProbe) } });

    await flushPromises();

    expect(rootVar('--board-bg')).toBe('red');
    expect(rootVar('--only-balloons')).toBe('1px');
  });

  it('sets the theme accent colour', async () => {
    const wrapper = mount(ThemeProvider, { slots: { default: () => h(TitleProbe) } });
    await flushPromises();
    expect(rootVar('--color-accent')).toBe('pink');

    useSettingsStore().settings.themeId = 'other' as never;
    await flushPromises();

    expect(rootVar('--color-accent')).toBe('teal');
    wrapper.unmount();
  });

  it('swaps the tokens and strings when the theme changes', async () => {
    const wrapper = mount(ThemeProvider, { slots: { default: () => h(TitleProbe) } });
    await flushPromises();

    useSettingsStore().settings.themeId = 'other' as never;
    await flushPromises();

    expect(rootVar('--board-bg')).toBe('blue');
    expect(rootVar('--only-balloons')).toBe('');
    expect(wrapper.get('[data-testid="title"]').text()).toBe('Other app');
  });
});
