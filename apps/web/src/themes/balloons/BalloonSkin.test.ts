import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Mark } from '@game/engine';

import { useSettingsStore } from '../../stores/settingsStore';
import type { PieceSkinProps } from '../types';
import BalloonSkin from './BalloonSkin.vue';
import { balloonsTheme } from './index';

const createdAudioContexts = vi.hoisted(() => ({ count: 0 }));

class FakeAudioContext {
  currentTime = 0;
  sampleRate = 8000;
  destination = {};
  constructor() {
    createdAudioContexts.count += 1;
  }
  resume = () => Promise.resolve();
  createBuffer = (_channels: number, length: number) => ({
    getChannelData: () => new Float32Array(length),
  });
  createBufferSource = () => ({ connect: (node: unknown) => node, start: vi.fn(), buffer: null });
  createGain = () => ({
    gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    connect: (node: unknown) => node,
  });
  createOscillator = () => ({
    frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), value: 0 },
    connect: (node: unknown) => node,
    start: vi.fn(),
    stop: vi.fn(),
  });
}

function stubMatchMedia(matches: boolean): void {
  vi.stubGlobal('matchMedia', () => ({
    matches,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

function mountSkin(props: Partial<PieceSkinProps> = {}) {
  return mount(BalloonSkin, {
    props: {
      width: 2,
      height: 1,
      state: Mark.UNKNOWN,
      paletteIndex: 0,
      highlighted: false,
      focused: false,
      mistake: false,
      ...props,
    },
  });
}

beforeEach(() => {
  localStorage.clear();
  setActivePinia(createPinia());
  createdAudioContexts.count = 0;
  stubMatchMedia(false);
  vi.stubGlobal('AudioContext', FakeAudioContext);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('balloonsTheme', () => {
  it('uses the balloon vocabulary and 6 to 8 palette colours', () => {
    expect(balloonsTheme.strings.remove).toBe('pop');
    expect(balloonsTheme.strings.removed).toBe('popped');
    expect(balloonsTheme.palette.length).toBeGreaterThanOrEqual(6);
    expect(balloonsTheme.palette.length).toBeLessThanOrEqual(8);
    expect(balloonsTheme.removeAnimationMs).toBe(450);
    expect(balloonsTheme.shareGlyphs).toEqual({ solved: '🎈', unsolved: '⬜', hint: '💡' });
  });
});

describe('BalloonSkin states', () => {
  it('draws an undecided balloon with a body and no kept marker or dashed outline', () => {
    const wrapper = mountSkin();

    expect(wrapper.find('.body').exists()).toBe(true);
    expect(wrapper.find('circle').exists()).toBe(false);
    expect(wrapper.find('[stroke-dasharray]').exists()).toBe(false);
  });

  it('draws a kept balloon with a centre marker', () => {
    const wrapper = mountSkin({ state: Mark.KEPT });

    expect(wrapper.find('.body').exists()).toBe(true);
    expect(wrapper.find('circle').exists()).toBe(true);
  });

  it('draws a popped piece as a dashed outline and a scrap, without a body', () => {
    const wrapper = mountSkin({ state: Mark.REMOVED });

    expect(wrapper.find('.body').exists()).toBe(false);
    expect(wrapper.find('.leftover rect').attributes('stroke-dasharray')).toBeDefined();
    expect(wrapper.find('.leftover path').exists()).toBe(true);
  });

  it('shows a thick dashed outline when highlighted and a badge on a mistake', () => {
    const wrapper = mountSkin({ highlighted: true, mistake: true });

    expect(
      wrapper.find('rect[stroke="var(--accent)"]').attributes('stroke-dasharray'),
    ).toBeDefined();
    expect(wrapper.find('svg > g:last-child path').exists()).toBe(true);
  });
});

describe('BalloonSkin motion', () => {
  it('bursts with six shards when a piece becomes popped', async () => {
    const wrapper = mountSkin();

    await wrapper.setProps({ state: Mark.REMOVED });

    expect(wrapper.find('.body--burst').exists()).toBe(true);
    expect(wrapper.findAll('.shard')).toHaveLength(6);
  });

  it('re-inflates when a popped piece is restored', async () => {
    const wrapper = mountSkin({ state: Mark.REMOVED });

    await wrapper.setProps({ state: Mark.UNKNOWN });

    expect(wrapper.find('.body--inflate').exists()).toBe(true);
  });

  it('does not animate a piece that is popped when first drawn', () => {
    const wrapper = mountSkin({ state: Mark.REMOVED });

    expect(wrapper.find('.shard').exists()).toBe(false);
    expect(wrapper.find('.leftover--settling').exists()).toBe(false);
  });

  it('marks the skin as reduced when the system asks for reduced motion', () => {
    stubMatchMedia(true);

    const wrapper = mountSkin();

    expect(wrapper.classes()).toContain('balloon-skin--reduced');
  });

  it('marks the skin as reduced when the setting is on', () => {
    useSettingsStore().settings.reducedMotion = 'on';

    const wrapper = mountSkin();

    expect(wrapper.classes()).toContain('balloon-skin--reduced');
  });

  it('is not reduced when the setting is off even if the system asks', () => {
    stubMatchMedia(true);
    useSettingsStore().settings.reducedMotion = 'off';

    const wrapper = mountSkin();

    expect(wrapper.classes()).not.toContain('balloon-skin--reduced');
  });
});

describe('BalloonSkin sound', () => {
  it('stays silent and creates no audio context while sound is off', async () => {
    const wrapper = mountSkin();

    await wrapper.setProps({ state: Mark.REMOVED });

    expect(createdAudioContexts.count).toBe(0);
  });

  it('plays only when sound is on, and creates the audio context on the first pop', async () => {
    useSettingsStore().settings.sound = true;
    const wrapper = mountSkin();
    expect(createdAudioContexts.count).toBe(0);

    await wrapper.setProps({ state: Mark.REMOVED });

    expect(createdAudioContexts.count).toBe(1);
    expect(wrapper.find('.body--burst').exists()).toBe(true);
  });
});
