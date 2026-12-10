import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Mark } from '@game/engine';

import { useSettingsStore } from '../../stores/settingsStore';
import type { PieceSkinProps } from '../types';
import BubbleSkin from './BubbleSkin.vue';
import { bubblewrapTheme } from './index';

function stubMatchMedia(matches: boolean): void {
  vi.stubGlobal('matchMedia', () => ({
    matches,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

function mountSkin(props: Partial<PieceSkinProps> = {}) {
  return mount(BubbleSkin, {
    props: {
      width: 2,
      height: 1,
      state: Mark.UNKNOWN,
      paletteIndex: 0,
      outlined: false,
      ...props,
    },
  });
}

beforeEach(() => {
  localStorage.clear();
  setActivePinia(createPinia());
  stubMatchMedia(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('bubblewrapTheme', () => {
  it('uses the bubble vocabulary and keeps the product name', () => {
    expect(bubblewrapTheme.strings).toMatchObject({
      piece: 'bubble',
      pieces: 'bubbles',
      remove: 'press',
      removed: 'pressed',
      keep: 'keep',
      kept: 'kept',
      appTitle: 'Balloons',
    });
  });

  it('sets its timing and share glyphs', () => {
    expect(bubblewrapTheme.removeAnimationMs).toBe(200);
    expect(bubblewrapTheme.shareGlyphs).toEqual({ solved: '🫧', unsolved: '⬜', hint: '💡' });
  });

  it('has a palette and no sounds or win effect', () => {
    expect(bubblewrapTheme.palette.length).toBeGreaterThan(0);
    expect(bubblewrapTheme.sounds).toBeUndefined();
    expect(bubblewrapTheme.WinEffect).toBeUndefined();
  });
});

describe('BubbleSkin', () => {
  it('draws an undecided bubble with a shine and no kept stripes', () => {
    const wrapper = mountSkin({ state: Mark.UNKNOWN });

    expect(wrapper.find('.body').exists()).toBe(true);
    expect(wrapper.find('.shine').exists()).toBe(true);
    expect(wrapper.find('.body--kept').exists()).toBe(false);
  });

  it('draws a kept bubble with the kept body class', () => {
    const wrapper = mountSkin({ state: Mark.KEPT });

    expect(wrapper.find('.body--kept').exists()).toBe(true);
  });

  it('draws nothing for a pressed bubble: the board draws its outline', () => {
    const wrapper = mountSkin({ state: Mark.REMOVED });

    expect(wrapper.find('.body').exists()).toBe(false);
  });

  it('plays the press transition when a bubble is pressed', async () => {
    const wrapper = mountSkin({ state: Mark.UNKNOWN });

    await wrapper.setProps({ state: Mark.REMOVED });

    expect(wrapper.find('.body--press').exists()).toBe(true);
  });

  it('plays the inflate transition when a pressed bubble is restored', async () => {
    const wrapper = mountSkin({ state: Mark.REMOVED });

    await wrapper.setProps({ state: Mark.UNKNOWN });

    expect(wrapper.find('.body--inflate').exists()).toBe(true);
  });

  it('adds the reduced-motion class when the setting is on', () => {
    useSettingsStore().settings.reducedMotion = 'on';

    expect(mountSkin().classes()).toContain('bubble-skin--reduced');
  });

  it('keeps motion when the setting is off, even if the system asks for less', () => {
    stubMatchMedia(true);
    useSettingsStore().settings.reducedMotion = 'off';

    expect(mountSkin().classes()).not.toContain('bubble-skin--reduced');
  });

  it('is hidden from screen readers, which get the piece button label instead', () => {
    expect(mountSkin().attributes('aria-hidden')).toBe('true');
  });
});
