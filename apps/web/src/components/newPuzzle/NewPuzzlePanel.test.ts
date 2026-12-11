import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import { buildBoard, decodeCode } from '@game/engine';
import type { Tier } from '@game/engine';

import { tierLabel } from '../../daily/formatDaily';
import { useGameStore } from '../../stores/gameStore';
import { DEFAULT_SETTINGS, useSettingsStore } from '../../stores/settingsStore';
import { themeGlobal } from '../board/testHelpers';
import NewPuzzlePanel from './NewPuzzlePanel.vue';

const engine = vi.hoisted(() => ({ analyseCalls: 0 }));

// No Worker in happy-dom: generation runs inline. `analyse` is counted to prove it is not called.
vi.mock('../../engine/useEngineWorker', async () => {
  const { createInlineEngineClient } = await import('../../engine/inlineEngine');
  const client = createInlineEngineClient();
  return {
    useEngineWorker: () => ({
      ...client,
      analyse: (code: string) => {
        engine.analyseCalls += 1;
        return client.analyse(code);
      },
    }),
  };
});

// Only expert is unavailable at 12×12, to test the disabled state.
vi.mock('../../newPuzzle/offered', () => ({
  isOffered: (size: number, tier: Tier) => !(size === 12 && tier === 'expert'),
}));

/** The radio whose visible text starts with `label` ("6×", "Easy"). */
function radio(wrapper: ReturnType<typeof mount>, label: string | number) {
  const found = wrapper
    .findAll('[role="radio"]')
    .find((candidate) => candidate.text().startsWith(String(label)));
  if (found === undefined) {
    throw new Error(`no radio named ${label}`);
  }
  return found;
}

function isChecked(radioWrapper: ReturnType<typeof radio>): boolean {
  return radioWrapper.attributes('aria-checked') === 'true';
}

async function mountPanel() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/p/:code', component: { template: '<div />' } },
    ],
  });
  await router.push('/');
  const wrapper = mount(NewPuzzlePanel, { global: { ...themeGlobal, plugins: [pinia, router] } });
  return { wrapper, router };
}

beforeEach(() => {
  localStorage.clear();
  engine.analyseCalls = 0;
});

describe('NewPuzzlePanel', () => {
  it('starts with the last-used size and difficulty', async () => {
    const { wrapper } = await mountPanel();

    expect(isChecked(radio(wrapper, `${DEFAULT_SETTINGS.lastSize}×`))).toBe(true);
    expect(isChecked(radio(wrapper, tierLabel(DEFAULT_SETTINGS.lastTier)))).toBe(true);
  });

  it('marks a combination that is not offered as unavailable, with the reason in its name', async () => {
    const { wrapper } = await mountPanel();

    await radio(wrapper, '12×').trigger('click');

    const expert = radio(wrapper, 'Expert');
    expect(expert.attributes('aria-disabled')).toBe('true');
    expect(expert.text()).toContain('Not at 12×12');
    // The spoken name is the label plus the hidden suffix; the visible "Not at" line is aria-hidden.
    expect(expert.get('.tier-label').text()).toBe('Expert, not available at this size');
    expect(expert.get('.tier-note').attributes('aria-hidden')).toBe('true');
    expect(radio(wrapper, 'Hard').attributes('aria-disabled')).toBeUndefined();
  });

  it('does not select an unavailable difficulty', async () => {
    const { wrapper } = await mountPanel();
    await radio(wrapper, '12×').trigger('click');

    await radio(wrapper, 'Expert').trigger('click');

    expect(useSettingsStore().settings.lastTier).not.toBe('expert');
  });

  it('skips an unavailable difficulty with the arrow keys', async () => {
    const { wrapper } = await mountPanel();
    await radio(wrapper, '12×').trigger('click');
    await radio(wrapper, 'Hard').trigger('click');

    await radio(wrapper, 'Hard').trigger('keydown', { key: 'ArrowRight' });

    expect(useSettingsStore().settings.lastTier).toBe('easy');
  });

  it('moves the difficulty choice when the new size does not offer it', async () => {
    const { wrapper } = await mountPanel();
    useSettingsStore().settings.lastTier = 'expert';

    await radio(wrapper, '12×').trigger('click');

    expect(useSettingsStore().settings.lastTier).toBe('easy');
  });

  it('shows the bigger-screen note only for sizes above 10', async () => {
    const { wrapper } = await mountPanel();
    expect(wrapper.find('.size-note').exists()).toBe(false);

    await radio(wrapper, '11×').trigger('click');

    expect(wrapper.get('.size-note').text()).toBe(
      'Best on a bigger screen. On a phone the squares get small.',
    );
  });

  it('labels Start with the chosen size and difficulty', async () => {
    const { wrapper } = await mountPanel();

    await radio(wrapper, '8×').trigger('click');
    await radio(wrapper, 'Hard').trigger('click');

    expect(wrapper.get('button[type="submit"]').text()).toBe('Make a 8×8 hard puzzle');
  });

  it('Start generates, opens the puzzle and the game store does not analyse it again', async () => {
    const { wrapper, router } = await mountPanel();
    await radio(wrapper, '6×').trigger('click');
    await radio(wrapper, 'Easy').trigger('click');

    await wrapper.get('form').trigger('submit');
    await vi.waitFor(() => {
      expect(router.currentRoute.value.path).toMatch(/^\/p\/[A-Za-z0-9_-]+$/);
    });
    await flushPromises();

    const code = String(router.currentRoute.value.params.code);
    const decoded = decodeCode(code);
    if (!decoded.ok) {
      throw new Error('generated code did not decode');
    }
    const game = useGameStore();
    game.load({ kind: 'code', code }, buildBoard(decoded.value));
    expect(game.analysis.status).toBe('unique');
    expect(game.solution).not.toBeNull();
    expect(engine.analyseCalls).toBe(0);
  });

  it('remembers the chosen size and difficulty in settings', async () => {
    const { wrapper } = await mountPanel();

    await radio(wrapper, '8×').trigger('click');
    await radio(wrapper, 'Hard').trigger('click');

    const stored: unknown = JSON.parse(localStorage.getItem('bp:v1:settings') ?? 'null');
    expect(stored).toMatchObject({ lastSize: 8, lastTier: 'hard' });
  });
});
