import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { evaluate } from '@game/engine';

import ClueList from './ClueList.vue';
import { EXAMPLE5_CODE, boardFromCode, marksFromDigits, themeGlobal } from './testHelpers';

const board = boardFromCode(EXAMPLE5_CODE);

function mountList() {
  return mount(ClueList, {
    props: { evaluation: evaluate(board, marksFromDigits('00000000000000')) },
    global: themeGlobal,
    attachTo: document.body,
  });
}

describe('ClueList', () => {
  it('lists every clue with its full label, rows first', () => {
    const wrapper = mountList();

    const items = wrapper.findAll('li');

    expect(items).toHaveLength(10);
    expect(items[0]?.text()).toMatch(/^Row 1: needs 3 squares/);
    expect(items[5]?.text()).toMatch(/^Column 1: needs 2 squares/);
  });

  it('is one tab stop that moves with the arrow keys', async () => {
    const wrapper = mountList();
    const list = wrapper.get('ul');

    await list.trigger('keydown', { key: 'ArrowDown' });

    const tabStops = wrapper.findAll('li').filter((item) => item.attributes('tabindex') === '0');
    expect(tabStops).toHaveLength(1);
    expect(tabStops[0]?.text()).toMatch(/^Row 2/);
    expect(document.activeElement?.textContent).toMatch(/Row 2/);
  });

  it('stops at the first and last clue', async () => {
    const wrapper = mountList();

    await wrapper.get('ul').trigger('keydown', { key: 'ArrowUp' });
    expect(document.activeElement?.textContent).toMatch(/Row 1/);
    await wrapper.get('ul').trigger('keydown', { key: 'End' });
    await wrapper.get('ul').trigger('keydown', { key: 'ArrowDown' });

    expect(document.activeElement?.textContent).toMatch(/Column 5/);
  });
});
