import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import UiChip from './UiChip.vue';

describe('UiChip', () => {
  it('shows its text as a paper pill by default', () => {
    const wrapper = mount(UiChip, { slots: { default: '8×8 · Medium' } });

    expect(wrapper.text()).toBe('8×8 · Medium');
    expect(wrapper.classes()).toContain('ui-chip--paper');
  });

  it('has a highlight variant', () => {
    expect(mount(UiChip, { props: { variant: 'highlight' } }).classes()).toContain(
      'ui-chip--highlight',
    );
  });

  it('hides its icon from screen readers', () => {
    const wrapper = mount(UiChip, { slots: { default: 'Streak 3', icon: '*' } });

    expect(wrapper.get('.ui-chip__icon').attributes('aria-hidden')).toBe('true');
  });
});
