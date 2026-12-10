import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { Mark } from '@game/engine';

import type { PieceSkinProps } from '../types';
import PieceSkin from './PieceSkin.vue';

function mountSkin(props: Partial<PieceSkinProps> = {}) {
  return mount(PieceSkin, {
    props: { width: 2, height: 1, state: Mark.UNKNOWN, paletteIndex: 0, outlined: false, ...props },
  });
}

describe('plain PieceSkin', () => {
  it('draws an undecided piece as a plain body', () => {
    const wrapper = mountSkin();

    expect(wrapper.find('.body').exists()).toBe(true);
    expect(wrapper.find('.body--kept').exists()).toBe(false);
  });

  it('draws a kept piece with the striped, thick-bordered body', () => {
    expect(mountSkin({ state: Mark.KEPT }).find('.body--kept').exists()).toBe(true);
  });

  it('draws nothing for a removed piece: the board draws its outline', () => {
    expect(mountSkin({ state: Mark.REMOVED }).find('.body').exists()).toBe(false);
  });

  it('adds the ink border only when outlined', () => {
    expect(mountSkin({ outlined: true }).find('.body--outlined').exists()).toBe(true);
    expect(mountSkin({ outlined: false }).find('.body--outlined').exists()).toBe(false);
  });

  it('is hidden from screen readers, which get the piece button label instead', () => {
    expect(mountSkin().attributes('aria-hidden')).toBe('true');
  });
});
