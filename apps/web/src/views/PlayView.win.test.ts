import type { VueWrapper } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { mountPlayView } from './testHelpers';

// No Worker in happy-dom: the engine runs inline (the real worker is covered by the E2E tests).
vi.mock('../engine/useEngineWorker', async () => {
  const { createInlineEngineClient } = await import('../engine/inlineEngine');
  const client = createInlineEngineClient();
  return { useEngineWorker: () => client };
});

/** The pieces to remove in the PLAN §3.3 example to solve it (B C E H K M N stay). */
const WINNING_PIECES = [0, 3, 5, 6, 8, 9, 11];

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

async function solve(wrapper: VueWrapper): Promise<void> {
  for (const id of WINNING_PIECES) {
    await wrapper.get(`[data-piece-id="${id}"]`).trigger('click');
  }
}

describe('PlayView win', () => {
  it('opens the win sheet when the player solves the puzzle, then the solved bar after closing', async () => {
    const wrapper = await mountPlayView();
    expect(wrapper.find('.solved-bar').exists()).toBe(false);

    await solve(wrapper);

    const dialog = document.querySelector('dialog');
    expect(dialog?.querySelector('h2')?.textContent?.trim()).toBe('Solved!');
    // The controls give way to the solved bar as soon as the puzzle is solved.
    expect(wrapper.find('.play-controls').exists()).toBe(false);
    expect(wrapper.get('.solved-bar').text()).toContain('Solved in');

    const close = [...document.querySelectorAll('dialog button')].find(
      (button) => button.textContent?.trim() === 'Look at the solved board',
    );
    close?.dispatchEvent(new Event('click'));
    await wrapper.vm.$nextTick();

    expect(document.querySelector('dialog')).toBeNull();
    expect(wrapper.find('.solved-bar').exists()).toBe(true);
  });

  it('shows the solved bar, not the win sheet, when a finished puzzle is opened again', async () => {
    const first = await mountPlayView();
    await solve(first);
    first.unmount();
    document.body.innerHTML = '';

    const reopened = await mountPlayView();

    expect(document.querySelector('dialog')).toBeNull();
    expect(reopened.get('.solved-bar').text()).toContain('Solved in');
    expect(reopened.find('.play-controls').exists()).toBe(false);
  });
});
