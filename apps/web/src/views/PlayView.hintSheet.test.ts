import { flushPromises } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EXAMPLE5_CODE } from '../components/board/testHelpers';
import { useGameStore } from '../stores/gameStore';
import { mountPlayView } from './testHelpers';

// No Worker in happy-dom: the engine runs inline (the real worker is covered by the E2E tests).
vi.mock('../engine/useEngineWorker', async () => {
  const { createInlineEngineClient } = await import('../engine/inlineEngine');
  const client = createInlineEngineClient();
  return { useEngineWorker: () => client };
});

// The example always has a simple step, so the "no simple step" outcome is forced here.
vi.mock('../hints/nextHint', () => ({
  HINT_TECHNIQUES: [],
  nextHintStep: () => null,
}));

function button(wrapper: VueWrapper, name: string) {
  const found = wrapper.findAll<HTMLButtonElement>('button').find((b) => b.text() === name);
  if (found === undefined) {
    throw new Error(`no "${name}" button`);
  }
  return found;
}

/** The text of the toast; the status line under the board repeats announcements, so it is not used. */
function toastText(wrapper: VueWrapper): string {
  return wrapper.find('.ui-toast').exists() ? wrapper.get('.ui-toast').text() : '';
}

function savedChecks(wrapper: VueWrapper): number {
  useGameStore(wrapper.vm.$pinia).flushSave();
  const [key] = Object.keys(localStorage).filter((name) => name.includes(EXAMPLE5_CODE));
  const saved = JSON.parse(localStorage.getItem(key ?? '') ?? '{}') as { checksUsed: number };
  return saved.checksUsed;
}

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Hint sheet with no simple step', () => {
  it('shows the outcome, and "Check" counts as a check, closes the sheet and shows the toast', async () => {
    const wrapper = await mountPlayView();
    await button(wrapper, 'Hint').trigger('click');
    expect(wrapper.get('[aria-label="Hint"] h2').text()).toBe('No simple step found');

    await wrapper.get('.hint-sheet__action').trigger('click');

    expect(wrapper.find('[aria-label="Hint"]').exists()).toBe(false);
    expect(toastText(wrapper)).toBe('No mistakes so far');
    expect(savedChecks(wrapper)).toBe(1);
  });

  it('hides the "No mistakes so far" toast after 2.2 s', async () => {
    vi.useFakeTimers();
    const wrapper = await mountPlayView();
    await button(wrapper, 'Check').trigger('click');
    expect(toastText(wrapper)).toBe('No mistakes so far');

    vi.advanceTimersByTime(2199);
    await flushPromises();
    expect(toastText(wrapper)).toBe('No mistakes so far');

    vi.advanceTimersByTime(1);
    await flushPromises();
    expect(toastText(wrapper)).toBe('');
  });

  it('keeps the "mistakes found" toast for 2.6 s', async () => {
    vi.useFakeTimers();
    const wrapper = await mountPlayView();
    await wrapper.get('[data-piece-id="1"]').trigger('click');
    await button(wrapper, 'Check').trigger('click');
    expect(toastText(wrapper)).toBe('1 mistake found');

    vi.advanceTimersByTime(2599);
    await flushPromises();
    expect(toastText(wrapper)).toBe('1 mistake found');

    vi.advanceTimersByTime(1);
    await flushPromises();
    expect(toastText(wrapper)).toBe('');
  });
});
