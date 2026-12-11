import { flushPromises } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EXAMPLE5_CODE } from '../components/board/testHelpers';
import { useAnnouncer } from '../composables/useAnnouncer';
import { nonUniqueCode } from '../engine/testPuzzles';
import { useGameStore } from '../stores/gameStore';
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

function pieceLabel(wrapper: VueWrapper, pieceId: number): string {
  return wrapper.get(`[data-piece-id="${pieceId}"]`).attributes('aria-label') ?? '';
}

function highlightedClues(wrapper: VueWrapper): string[] {
  return wrapper
    .findAll('[role="img"]')
    .map((clue) => clue.attributes('aria-label') ?? '')
    .filter((label) => label.endsWith('part of the hint'));
}

/** What the game store wrote to localStorage for the example puzzle. */
function savedGame(wrapper: VueWrapper): { hintsUsed: number; checksUsed: number } {
  useGameStore(wrapper.vm.$pinia).flushSave();
  const [key] = Object.keys(localStorage).filter((name) => name.includes(EXAMPLE5_CODE));
  return JSON.parse(localStorage.getItem(key ?? '') ?? '{}') as {
    hintsUsed: number;
    checksUsed: number;
  };
}

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('Check and Hint availability', () => {
  it('stays off while the solution is unknown', async () => {
    const wrapper = await mountPlayView(nonUniqueCode());

    expect(button(wrapper, 'Check').element.disabled).toBe(true);
    expect(button(wrapper, 'Hint').element.disabled).toBe(true);
  });

  it('turns on once the puzzle is proven unique', async () => {
    const wrapper = await mountPlayView();

    expect(button(wrapper, 'Check').element.disabled).toBe(false);
    expect(button(wrapper, 'Hint').element.disabled).toBe(false);
  });
});

describe('Hint', () => {
  it('explains row 4 first, highlights it, and Apply removes J', async () => {
    const wrapper = await mountPlayView();

    await button(wrapper, 'Hint').trigger('click');

    const banner = wrapper.get('[aria-label="Hint"]');
    expect(banner.text()).toMatch(/Row 4/);
    expect(highlightedClues(wrapper)).toHaveLength(1);
    expect(highlightedClues(wrapper)[0]).toMatch(/^Row 4:/);
    expect(pieceLabel(wrapper, 9)).toMatch(/part of the hint/);
    expect(banner.get('h2').text()).toBe('Next step');
    expect(message.value).toBe(`Next step. ${banner.get('p').text()}`);

    await button(wrapper, 'Remove it for me').trigger('click');

    expect(pieceLabel(wrapper, 9)).toMatch(/removed$/);
    expect(wrapper.find('[aria-label="Hint"]').exists()).toBe(false);
  });

  it('draws the decided piece as the target and the rest of the line as involved', async () => {
    const wrapper = await mountPlayView();

    await button(wrapper, 'Hint').trigger('click');

    const target = wrapper.get('[data-piece-id="9"]');
    expect(target.find('.piece-ring--target').exists()).toBe(true);
    const involved = wrapper.findAll('.piece-ring--involved');
    expect(involved.length).toBeGreaterThan(0);
    expect(involved.some((ring) => target.element.contains(ring.element))).toBe(false);
    expect(wrapper.findAll('.board-band')).toHaveLength(1);
  });

  it('explains column 3 second, and one Undo reverts the three pieces it kept', async () => {
    const wrapper = await mountPlayView();
    await button(wrapper, 'Hint').trigger('click');
    await button(wrapper, 'Remove it for me').trigger('click');

    await button(wrapper, 'Hint').trigger('click');

    expect(highlightedClues(wrapper)[0]).toMatch(/^Column 3:/);
    await button(wrapper, 'Keep it for me').trigger('click');
    for (const pieceId of [1, 7, 12]) {
      expect(pieceLabel(wrapper, pieceId)).toMatch(/kept$/);
    }

    await button(wrapper, 'Undo').trigger('click');

    for (const pieceId of [1, 7, 12]) {
      expect(pieceLabel(wrapper, pieceId)).toMatch(/undecided$/);
    }
    expect(pieceLabel(wrapper, 9)).toMatch(/removed$/);
  });

  it('opens with the H key, and a repeated press does not count a second request', async () => {
    const wrapper = await mountPlayView();

    await wrapper.get('[data-piece-id="2"]').trigger('keydown', { key: 'h' });
    await wrapper.get('[data-piece-id="2"]').trigger('keydown', { key: 'h' });

    expect(wrapper.find('[aria-label="Hint"]').exists()).toBe(true);
    expect(savedGame(wrapper).hintsUsed).toBe(1);
  });

  it('closes with Got it, the close button and Escape', async () => {
    const wrapper = await mountPlayView();
    await button(wrapper, 'Hint').trigger('click');

    await button(wrapper, 'Got it').trigger('click');
    expect(wrapper.find('[aria-label="Hint"]').exists()).toBe(false);

    await button(wrapper, 'Hint').trigger('click');
    await wrapper.get('[aria-label="Close hint"]').trigger('click');
    expect(wrapper.find('[aria-label="Hint"]').exists()).toBe(false);

    await button(wrapper, 'Hint').trigger('click');
    await wrapper.get('[aria-label="Hint"]').trigger('keydown', { key: 'Escape' });
    expect(wrapper.find('[aria-label="Hint"]').exists()).toBe(false);
  });

  it('closes when the player makes a move', async () => {
    const wrapper = await mountPlayView();
    await button(wrapper, 'Hint').trigger('click');

    await wrapper.get('[data-piece-id="2"]').trigger('click');

    expect(wrapper.find('[aria-label="Hint"]').exists()).toBe(false);
  });

  it('says there is a mistake before any step, and Show me flags the piece', async () => {
    const wrapper = await mountPlayView();
    await wrapper.get('[data-piece-id="1"]').trigger('click');

    await button(wrapper, 'Hint').trigger('click');

    expect(wrapper.get('[aria-label="Hint"] h2').text()).toBe("There's a mistake");
    expect(pieceLabel(wrapper, 1)).not.toMatch(/mistake/);
    expect(highlightedClues(wrapper)).toEqual([]);

    await button(wrapper, 'Show me').trigger('click');

    expect(pieceLabel(wrapper, 1)).toMatch(/mistake$/);
    expect(wrapper.get('[aria-label="Hint"] h2').text()).toBe('Here it is');
    expect(wrapper.findAll('button').some((b) => b.text() === 'Show me')).toBe(false);
  });

  it('counts the request in hintsUsed, and saves it', async () => {
    const wrapper = await mountPlayView();

    await button(wrapper, 'Hint').trigger('click');

    expect(savedGame(wrapper).hintsUsed).toBe(1);
  });
});

describe('Check', () => {
  it('flags every wrong piece, announces the count, and clears on the next move', async () => {
    const wrapper = await mountPlayView();
    await wrapper.get('[data-piece-id="1"]').trigger('click');
    await wrapper.get('[data-piece-id="0"]').trigger('contextmenu');

    await button(wrapper, 'Check').trigger('click');

    expect(pieceLabel(wrapper, 1)).toMatch(/mistake$/);
    expect(pieceLabel(wrapper, 0)).toMatch(/mistake$/);
    expect(message.value).toBe('2 mistakes found.');

    await wrapper.get('[data-piece-id="1"]').trigger('click');

    expect(pieceLabel(wrapper, 0)).not.toMatch(/mistake/);
  });

  it('shows "No mistakes so far" on a clean board', async () => {
    const wrapper = await mountPlayView();
    await wrapper.get('[data-piece-id="9"]').trigger('click');

    await button(wrapper, 'Check').trigger('click');

    expect(wrapper.text()).toMatch(/No mistakes so far/);
    expect(message.value).toBe('No mistakes so far.');
  });

  it('counts every use in checksUsed, and saves it', async () => {
    const wrapper = await mountPlayView();

    await button(wrapper, 'Check').trigger('click');
    await button(wrapper, 'Check').trigger('click');

    expect(savedGame(wrapper).checksUsed).toBe(2);
  });
});

describe('Timer display', () => {
  it('shows the time in the header, and hides it when the setting is off', async () => {
    const wrapper = await mountPlayView();
    expect(wrapper.get('[role="timer"]').text()).toMatch(/^\d+:\d{2}$/);

    useSettingsStore(wrapper.vm.$pinia).settings.showTimer = false;
    await flushPromises();

    expect(wrapper.find('[role="timer"]').exists()).toBe(false);
  });

  it('names the time in words and is not a live region', async () => {
    const wrapper = await mountPlayView();
    const timer = wrapper.get('[role="timer"]');

    expect(timer.attributes('aria-label')).toMatch(/^Time played: \d+ (second|minute)s?/);
    expect(timer.attributes('aria-live')).toBeUndefined();
  });
});
