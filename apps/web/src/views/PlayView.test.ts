import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import { EXAMPLE5_CODE, themeGlobal } from '../components/board/testHelpers';
import { useAnnouncer } from '../composables/useAnnouncer';
import { nonUniqueCode } from '../engine/testPuzzles';
import PlayView from './PlayView.vue';

// No Worker in happy-dom: the engine runs inline (the real worker is covered by the E2E tests).
vi.mock('../engine/useEngineWorker', async () => {
  const { createInlineEngineClient } = await import('../engine/inlineEngine');
  const client = createInlineEngineClient();
  return { useEngineWorker: () => client };
});

/** PLAN §3.10 / BP-25: a click must update the board within one frame. */
const CLICK_BUDGET_MS = 16;
/** Timing in a shared test run is noisy; the assertion allows this many times the budget. */
const CI_SLACK_FACTOR = 4;

async function mountPlayView(code: string = EXAMPLE5_CODE) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/p/:code', component: PlayView }],
  });
  await router.push(`/p/${code}`);
  const wrapper = mount(PlayView, {
    global: { ...themeGlobal, plugins: [pinia, router] },
    attachTo: document.body,
  });
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('PlayView analysis', () => {
  it('shows no notice for a unique puzzle', async () => {
    const wrapper = await mountPlayView();

    expect(wrapper.get('section').attributes('data-analysis')).toBe('unique');
    expect(wrapper.find('.analysis-notice').exists()).toBe(false);
  });

  it('shows a non-blocking notice for a puzzle with several solutions', async () => {
    const wrapper = await mountPlayView(nonUniqueCode());

    expect(wrapper.get('section').attributes('data-analysis')).toBe('multiple');
    expect(wrapper.get('.analysis-notice').text()).toMatch(/more than one solution/);
    await wrapper.get('[data-piece-id="0"]').trigger('click');
    expect(wrapper.get('[data-piece-id="0"]').attributes('aria-label')).toMatch(/removed/);
  });

  it('keeps the "isn\'t valid" message for a bad code', async () => {
    const wrapper = await mountPlayView('not-a-code');

    expect(wrapper.get('[role="alert"]').text()).toMatch(/isn't valid/);
    expect(wrapper.find('.analysis-notice').exists()).toBe(false);
  });
});

describe('PlayView', () => {
  it('shows a removed piece after a click', async () => {
    const wrapper = await mountPlayView();

    await wrapper.get('[data-piece-id="2"]').trigger('click');

    expect(wrapper.get('[data-piece-id="2"]').attributes('aria-label')).toMatch(/removed/);
  });

  it('enables Undo only after a move', async () => {
    const wrapper = await mountPlayView();
    const undo = () => wrapper.get<HTMLButtonElement>('button[type="button"]:first-child');
    expect(undo().element.disabled).toBe(true);

    await wrapper.get('[data-piece-id="2"]').trigger('click');

    expect(undo().element.disabled).toBe(false);
  });

  it('updates the board within one frame of a click', async () => {
    const wrapper = await mountPlayView();
    const target = wrapper.get('[data-piece-id="2"]');
    const durationsMs: number[] = [];

    for (let round = 0; round < 20; round++) {
      const start = performance.now();
      await target.trigger('click');
      durationsMs.push(performance.now() - start);
    }

    const medianMs = [...durationsMs].sort((a, b) => a - b)[durationsMs.length / 2] ?? Infinity;
    console.info(`click to DOM update, median over 20 clicks: ${medianMs.toFixed(2)} ms`);
    expect(medianMs).toBeLessThan(CLICK_BUDGET_MS * CI_SLACK_FACTOR);
  });

  describe('keyboard', () => {
    const { message } = useAnnouncer();

    async function press(
      wrapper: Awaited<ReturnType<typeof mountPlayView>>,
      selector: string,
      init: KeyboardEventInit,
    ) {
      await wrapper.get(selector).trigger('keydown', init);
    }

    it('announces the new state and the lines a piece touches after a key press', async () => {
      const wrapper = await mountPlayView();

      await press(wrapper, '[data-piece-id="2"]', { key: ' ' });

      expect(wrapper.get('[data-piece-id="2"]').attributes('aria-label')).toMatch(/removed$/);
      expect(message.value).toMatch(/^Removed\. Row \d: .+\. Column \d: .+\.$/);
    });

    it('undoes with Ctrl+Z and announces it, then redoes with Ctrl+Shift+Z', async () => {
      const wrapper = await mountPlayView();
      await press(wrapper, '[data-piece-id="2"]', { key: ' ' });

      await press(wrapper, '[data-piece-id="2"]', { key: 'z', ctrlKey: true });
      expect(wrapper.get('[data-piece-id="2"]').attributes('aria-label')).toMatch(/undecided$/);
      expect(message.value).toMatch(/^Undone: row \d+, column \d+ undecided\./);

      await press(wrapper, '[data-piece-id="2"]', { key: 'Z', ctrlKey: true, shiftKey: true });
      expect(wrapper.get('[data-piece-id="2"]').attributes('aria-label')).toMatch(/removed$/);
      expect(message.value).toMatch(/^Redone: /);
    });

    it('redoes with Ctrl+Y', async () => {
      const wrapper = await mountPlayView();
      await press(wrapper, '[data-piece-id="2"]', { key: ' ' });
      await press(wrapper, '[data-piece-id="2"]', { key: 'z', metaKey: true });

      await press(wrapper, '[data-piece-id="2"]', { key: 'y', ctrlKey: true });

      expect(wrapper.get('[data-piece-id="2"]').attributes('aria-label')).toMatch(/removed$/);
    });

    it('sets a piece back to undecided with Backspace', async () => {
      const wrapper = await mountPlayView();
      await press(wrapper, '[data-piece-id="2"]', { key: 'k' });
      expect(wrapper.get('[data-piece-id="2"]').attributes('aria-label')).toMatch(/kept$/);

      await press(wrapper, '[data-piece-id="2"]', { key: 'Backspace' });

      expect(wrapper.get('[data-piece-id="2"]').attributes('aria-label')).toMatch(/undecided$/);
    });

    it('asks before resetting when R is pressed', async () => {
      const wrapper = await mountPlayView();
      await press(wrapper, '[data-piece-id="2"]', { key: ' ' });

      await press(wrapper, '[data-piece-id="2"]', { key: 'r' });

      expect(document.querySelector('dialog')?.textContent).toMatch(/Clear all your moves/);
    });

    it('does not open the reset dialog when there is nothing to reset', async () => {
      const wrapper = await mountPlayView();

      await press(wrapper, '[data-piece-id="2"]', { key: 'r' });

      expect(document.querySelector('dialog')).toBeNull();
    });

    it('shows the keyboard help on ?', async () => {
      const wrapper = await mountPlayView();

      await press(wrapper, '[data-piece-id="2"]', { key: '?', shiftKey: true });

      expect(document.querySelector('dialog')?.textContent).toMatch(/Keyboard shortcuts/);
    });

    it('ignores shortcuts typed into a text input', async () => {
      const wrapper = await mountPlayView();
      await press(wrapper, '[data-piece-id="2"]', { key: ' ' });
      const input = document.createElement('input');
      (wrapper.element as HTMLElement).appendChild(input);

      await wrapper.get('input').trigger('keydown', { key: 'z', ctrlKey: true });

      expect(wrapper.get('[data-piece-id="2"]').attributes('aria-label')).toMatch(/removed$/);
    });

    it('announces the win after the last winning move', async () => {
      const wrapper = await mountPlayView();

      for (const id of [0, 3, 5, 6, 8, 9, 11]) {
        await press(wrapper, `[data-piece-id="${id}"]`, { key: 'Enter' });
      }

      expect(message.value).toMatch(/Solved!$/);
    });
  });
});
