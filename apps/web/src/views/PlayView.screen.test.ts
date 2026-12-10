import { flushPromises } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAnnouncer } from '../composables/useAnnouncer';
import { useSettingsStore } from '../stores/settingsStore';
import { mountPlayView } from './testHelpers';

// No Worker in happy-dom: the engine runs inline (the real worker is covered by the E2E tests).
vi.mock('../engine/useEngineWorker', async () => {
  const { createInlineEngineClient } = await import('../engine/inlineEngine');
  const client = createInlineEngineClient();
  return { useEngineWorker: () => client };
});

const { message } = useAnnouncer();

function button(wrapper: VueWrapper, name: string) {
  const found = wrapper.findAll<HTMLButtonElement>('button').find((b) => b.text() === name);
  if (found === undefined) {
    throw new Error(`no "${name}" button`);
  }
  return found;
}

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('PlayView header', () => {
  it('labels a shared puzzle "Puzzle" with its size and a share button', async () => {
    const wrapper = await mountPlayView();

    expect(wrapper.get('.play-header__label').text()).toBe('Puzzle');
    expect(wrapper.get('h1').text()).toBe('5×5');
    expect(wrapper.get('button[aria-label="Share puzzle"]').exists()).toBe(true);
    expect(wrapper.find('.play-chips').text()).not.toContain('streak');
  });
});

describe('PlayView status line', () => {
  it('copies the latest announcement and is hidden from screen readers', async () => {
    const wrapper = await mountPlayView();
    expect(wrapper.get('.status-line').attributes('aria-hidden')).toBe('true');

    await wrapper.get('[data-piece-id="2"]').trigger('click');
    await flushPromises();

    expect(wrapper.get('.status-line').text()).toBe(message.value);
    expect(wrapper.get('.status-line').text()).toMatch(/^Removed\. Row \d: /);
  });

  it('says what the tool does when it changes', async () => {
    const wrapper = await mountPlayView();

    await wrapper.get('[role="radio"][aria-checked="false"]').trigger('click');
    await flushPromises();

    expect(wrapper.get('.status-line').text()).toBe('Tool: Keep. Long-press removes.');
  });

  it('leaves the speaking to the live region: no other live region is added', async () => {
    const wrapper = await mountPlayView();

    expect(wrapper.find('.status-line[aria-live]').exists()).toBe(false);
    expect(wrapper.find('.status-line[role]').exists()).toBe(false);
  });
});

describe('PlayView controls', () => {
  it('has a "Tap to" tool row in tool mode, and none in cycle mode', async () => {
    const wrapper = await mountPlayView();
    const group = wrapper.get('[role="radiogroup"]');

    expect(group.attributes('aria-labelledby')).toBe('tool-label');
    expect(wrapper.get('#tool-label').text()).toBe('Tap to');
    expect(group.findAll('[role="radio"]').map((radio) => radio.text())).toEqual([
      'Remove',
      'Keep',
    ]);
    expect(group.get('[aria-checked="true"]').text()).toBe('Remove');

    useSettingsStore(wrapper.vm.$pinia).settings.inputMode = 'cycle';
    await flushPromises();

    expect(wrapper.find('[role="radiogroup"]').exists()).toBe(false);
  });

  it('names Check "Check for mistakes" and keeps the Check and Hint shortcuts', async () => {
    const wrapper = await mountPlayView();

    const check = wrapper.get('button[aria-label="Check for mistakes"]');
    expect(check.attributes('aria-keyshortcuts')).toBe('C');
    expect(button(wrapper, 'Hint').attributes('aria-keyshortcuts')).toBe('H');
  });

  it('confirms Reset with "Start over?", clears on "Clear board" and says so', async () => {
    const wrapper = await mountPlayView();
    await wrapper.get('[data-piece-id="2"]').trigger('click');

    await button(wrapper, 'Reset').trigger('click');
    const dialog = document.querySelector('dialog');
    expect(dialog?.querySelector('h2')?.textContent?.trim()).toBe('Start over?');
    expect(dialog?.textContent).toContain(
      'This clears every move on the board. You can undo it straight after.',
    );
    const clear = [...(dialog?.querySelectorAll('button') ?? [])].find(
      (b) => b.textContent?.trim() === 'Clear board',
    );
    clear?.click();
    await flushPromises();

    expect(wrapper.get('[data-piece-id="2"]').attributes('aria-label')).toMatch(/undecided$/);
    expect(message.value).toBe('Board cleared. Undo brings your moves back.');
    expect(wrapper.get('.status-line').text()).toBe(message.value);
  });

  it('keeps the moves when Cancel is chosen', async () => {
    const wrapper = await mountPlayView();
    await wrapper.get('[data-piece-id="2"]').trigger('click');

    await button(wrapper, 'Reset').trigger('click');
    const cancel = [...(document.querySelector('dialog')?.querySelectorAll('button') ?? [])].find(
      (b) => b.textContent?.trim() === 'Cancel',
    );
    cancel?.click();
    await flushPromises();

    expect(wrapper.get('[data-piece-id="2"]').attributes('aria-label')).toMatch(/removed$/);
  });
});

describe('PlayView toasts', () => {
  it('shows "No mistakes so far" as a toast hidden from screen readers', async () => {
    const wrapper = await mountPlayView();
    await wrapper.get('[data-piece-id="9"]').trigger('click');

    await button(wrapper, 'Check').trigger('click');

    const toast = wrapper.get('.ui-toast');
    expect(toast.text()).toBe('No mistakes so far');
    expect(toast.element.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(message.value).toBe('No mistakes so far.');
    expect(wrapper.find('p.notice').exists()).toBe(false);
  });

  it('says "Link copied!" after sharing the puzzle link', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    const wrapper = await mountPlayView();

    await wrapper.get('button[aria-label="Share puzzle"]').trigger('click');
    await flushPromises();

    expect(wrapper.get('.ui-toast').text()).toBe('Link copied!');
    expect(message.value).toBe('Link copied!');
  });
});

describe('PlayView clue list', () => {
  it('keeps the clue text list and the shortcuts button in a collapsed details', async () => {
    const wrapper = await mountPlayView();
    const details = wrapper.get<HTMLDetailsElement>('details.clue-details');

    expect(details.element.open).toBe(false);
    expect(details.get('summary').text()).toBe('All clues as text');
    expect(details.find('ul[aria-label="Clues"]').exists()).toBe(true);
    expect(details.findAll('button').map((b) => b.text())).toContain('Keyboard shortcuts');
  });
});
