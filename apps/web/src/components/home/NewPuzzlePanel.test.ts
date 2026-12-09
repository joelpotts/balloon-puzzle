import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import { buildBoard, decodeCode } from '@game/engine';
import type { Tier } from '@game/engine';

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

function radio(wrapper: ReturnType<typeof mount>, name: string, value: string | number) {
  return wrapper.get<HTMLInputElement>(`input[name="${name}"][value="${value}"]`);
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

    expect(radio(wrapper, 'puzzle-size', DEFAULT_SETTINGS.lastSize).element.checked).toBe(true);
    expect(radio(wrapper, 'puzzle-difficulty', DEFAULT_SETTINGS.lastTier).element.checked).toBe(
      true,
    );
  });

  it('disables a combination that is not offered and explains why', async () => {
    const { wrapper } = await mountPanel();

    await radio(wrapper, 'puzzle-size', 12).setValue();

    const expert = radio(wrapper, 'puzzle-difficulty', 'expert');
    expect(expert.element.disabled).toBe(true);
    expect(expert.element.closest('label')?.getAttribute('title')).toBe(
      'Not available at this size',
    );
    expect(radio(wrapper, 'puzzle-difficulty', 'hard').element.disabled).toBe(false);
  });

  it('moves the difficulty choice when the new size does not offer it', async () => {
    const { wrapper } = await mountPanel();
    useSettingsStore().settings.lastTier = 'expert';

    await radio(wrapper, 'puzzle-size', 12).setValue();

    expect(useSettingsStore().settings.lastTier).toBe('easy');
  });

  it('shows the bigger-screen note only for sizes above 10', async () => {
    const { wrapper } = await mountPanel();
    expect(wrapper.find('.size-note').exists()).toBe(false);

    await radio(wrapper, 'puzzle-size', 11).setValue();

    expect(wrapper.get('.size-note').text()).toBe('Best on a bigger screen');
  });

  it('Start generates, opens the puzzle and the game store does not analyse it again', async () => {
    const { wrapper, router } = await mountPanel();
    await radio(wrapper, 'puzzle-size', 6).setValue();
    await radio(wrapper, 'puzzle-difficulty', 'easy').setValue();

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

    await radio(wrapper, 'puzzle-size', 8).setValue();
    await radio(wrapper, 'puzzle-difficulty', 'hard').setValue();

    const stored: unknown = JSON.parse(localStorage.getItem('bp:v1:settings') ?? 'null');
    expect(stored).toMatchObject({ lastSize: 8, lastTier: 'hard' });
  });
});
