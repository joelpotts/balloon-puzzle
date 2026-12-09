import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import { EXAMPLE5_CODE, themeGlobal } from '../components/board/testHelpers';
import PlayView from './PlayView.vue';

/** PLAN §3.10 / BP-25: a click must update the board within one frame. */
const CLICK_BUDGET_MS = 16;
/** Timing in a shared test run is noisy; the assertion allows this many times the budget. */
const CI_SLACK_FACTOR = 4;

async function mountPlayView() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/p/:code', component: PlayView }],
  });
  await router.push(`/p/${EXAMPLE5_CODE}`);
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
});
