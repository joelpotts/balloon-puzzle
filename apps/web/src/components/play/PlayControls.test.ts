import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { themeGlobal } from '../board/testHelpers';
import PlayControls from './PlayControls.vue';

function mountControls(props: {
  desktop: boolean;
  isApple?: boolean;
  tool?: 'primary' | 'secondary';
}) {
  return mount(PlayControls, {
    props: {
      tool: 'primary',
      canUndo: true,
      canRedo: true,
      canReset: true,
      canAssist: true,
      showToolRow: true,
      ...props,
    },
    global: themeGlobal,
  });
}

function keyCaps(wrapper: ReturnType<typeof mountControls>): string[] {
  return wrapper.findAll('.action__key').map((key) => key.text());
}

describe('PlayControls on desktop', () => {
  it('shows ⌘ on Apple platforms', () => {
    const wrapper = mountControls({ desktop: true, isApple: true });

    expect(keyCaps(wrapper)).toEqual(['⌘Z', '⇧⌘Z', 'R', 'C', 'H']);
  });

  it('shows Ctrl elsewhere', () => {
    const wrapper = mountControls({ desktop: true, isApple: false });

    expect(keyCaps(wrapper)).toEqual(['Ctrl Z', 'Ctrl ⇧Z', 'R', 'C', 'H']);
  });

  it('keeps the button names free of the key caps', () => {
    const wrapper = mountControls({ desktop: true, isApple: true });

    const undo = wrapper.findAll('button').find((b) => b.text().startsWith('Undo'));

    expect(undo?.get('.action__key').attributes('aria-hidden')).toBe('true');
    expect(wrapper.find('.ui-button__icon').exists()).toBe(false);
  });

  it('asks "Click to" and explains both clicks in the theme words', () => {
    const wrapper = mountControls({ desktop: true });

    expect(wrapper.get('#tool-label').text()).toBe('Click to');
    expect(wrapper.get('.tool-help').text()).toBe('Click removes. Right-click keeps.');
  });

  it('swaps the help text when the keep tool is chosen', () => {
    const wrapper = mountControls({ desktop: true, tool: 'secondary' });

    expect(wrapper.get('.tool-help').text()).toBe('Click keeps. Right-click removes.');
  });
});

describe('PlayControls on a phone', () => {
  it('has icons, no key caps and "Tap to"', () => {
    const wrapper = mountControls({ desktop: false });

    expect(wrapper.find('.action__key').exists()).toBe(false);
    expect(wrapper.find('.tool-help').exists()).toBe(false);
    expect(wrapper.get('#tool-label').text()).toBe('Tap to');
    expect(wrapper.find('.ui-button__icon').exists()).toBe(true);
  });
});
