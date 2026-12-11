import { flushPromises } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { mountPlayView } from './testHelpers';

// No Worker in happy-dom: the engine runs inline (the real worker is covered by the E2E tests).
vi.mock('../engine/useEngineWorker', async () => {
  const { createInlineEngineClient } = await import('../engine/inlineEngine');
  const client = createInlineEngineClient();
  return { useEngineWorker: () => client };
});

function button(wrapper: VueWrapper, name: string) {
  const found = wrapper
    .findAll<HTMLButtonElement>('button')
    .find((b) => b.text().startsWith(name) && !b.classes().includes('piece-view'));
  if (found === undefined) {
    throw new Error(`no "${name}" button`);
  }
  return found;
}

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('PlayView on desktop', () => {
  it('lays the screen out in two columns', async () => {
    const wrapper = await mountPlayView(undefined, { desktop: true });

    expect(wrapper.classes()).toContain('play--split');
    expect(wrapper.get('h1').text()).toBe('5×5');
    expect(wrapper.get('.play-header').classes()).toContain('play-header--desktop');
    expect(button(wrapper, 'Share puzzle').exists()).toBe(true);
    expect(wrapper.find('.play-chips').exists()).toBe(false);
  });

  it('keeps the phone layout on a narrow screen', async () => {
    const wrapper = await mountPlayView();

    expect(wrapper.classes()).not.toContain('play--split');
    expect(wrapper.find('.status-card').exists()).toBe(false);
    expect(wrapper.find('.status-line').exists()).toBe(true);
    expect(wrapper.find('.hint-sheet--card').exists()).toBe(false);
  });

  it('opens the clue list with Rows and Columns, and links to the keyboard help', async () => {
    const wrapper = await mountPlayView(undefined, { desktop: true });
    const details = wrapper.get<HTMLDetailsElement>('details.clue-details');

    expect(details.element.open).toBe(true);
    expect(details.get('ol[aria-label="Rows"]').findAll('li')).toHaveLength(5);
    expect(details.get('ol[aria-label="Columns"]').findAll('li')).toHaveLength(5);
    expect(details.find('button').exists()).toBe(false);
    expect(wrapper.get('a.keys-link').attributes('href')).toBe('/help#keys');
  });

  it('shows the key caps for the platform on the action buttons, hidden from screen readers', async () => {
    const wrapper = await mountPlayView(undefined, { desktop: true });

    const keys = wrapper.findAll('.action__key');

    expect(keys).toHaveLength(5);
    expect(keys.every((key) => key.attributes('aria-hidden') === 'true')).toBe(true);
    expect(keys.map((key) => key.text()).slice(2)).toEqual(['R', 'C', 'H']);
    expect(wrapper.get('[aria-keyshortcuts="H"]').attributes('aria-label')).toBeUndefined();
  });

  it('shows the last announcement on the status card, hidden from screen readers', async () => {
    const wrapper = await mountPlayView(undefined, { desktop: true });
    expect(wrapper.get('.status-card-slot').attributes('aria-hidden')).toBe('true');

    await wrapper.get('[data-piece-id="2"]').trigger('click');
    await flushPromises();

    expect(wrapper.get('.status-card').text()).toMatch(/^Removed\. Row \d: /);
  });

  it('says which piece has focus while the arrow keys move between pieces', async () => {
    const wrapper = await mountPlayView(undefined, { desktop: true });
    const first = wrapper.get<HTMLButtonElement>('[data-piece-id="0"]');

    first.element.focus();
    await flushPromises();
    expect(wrapper.get('.status-card').text()).toMatch(/^Focused: .*row 1, column 1/i);

    await first.trigger('keydown', { key: 'ArrowRight' });
    await flushPromises();

    expect(wrapper.get('.status-card').text()).toMatch(/^Focused: .*columns 2 to 3/i);
    expect(wrapper.get('.status-card-slot').attributes('aria-hidden')).toBe('true');
    expect(wrapper.find('.status-card[aria-live], .status-card[role]').exists()).toBe(false);
  });

  it('shows the hint as a card below the actions, and Escape returns focus to the board', async () => {
    const wrapper = await mountPlayView(undefined, { desktop: true });

    await button(wrapper, 'Hint').trigger('click');
    await flushPromises();

    const card = wrapper.get('.hint-sheet--card');
    expect(card.attributes('aria-label')).toBe('Hint');
    // The card repeats what the status card would say, so the status card stays quiet.
    expect(wrapper.find('.status-card').exists()).toBe(false);

    await card.trigger('keydown', { key: 'Escape' });
    await flushPromises();

    expect(wrapper.find('.hint-sheet').exists()).toBe(false);
    expect(document.activeElement?.hasAttribute('data-piece-id')).toBe(true);
  });
});
