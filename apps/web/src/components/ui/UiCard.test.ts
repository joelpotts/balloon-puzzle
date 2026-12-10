import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import UiCard from './UiCard.vue';

describe('UiCard', () => {
  it('is a paper section by default', () => {
    const wrapper = mount(UiCard, { slots: { default: 'Body' } });

    expect((wrapper.element as HTMLElement).tagName).toBe('SECTION');
    expect(wrapper.classes()).toContain('ui-card--paper');
    expect(wrapper.text()).toBe('Body');
  });

  it('renders the element it is asked to', () => {
    expect((mount(UiCard, { props: { as: 'aside' } }).element as HTMLElement).tagName).toBe(
      'ASIDE',
    );
  });

  it('is named by the element in its heading slot', () => {
    const wrapper = mount(UiCard, {
      props: { labelledBy: 'card-title' },
      slots: { heading: '<h2 id="card-title">Stats</h2>', default: 'Body' },
    });

    expect(wrapper.attributes('aria-labelledby')).toBe('card-title');
    expect(wrapper.get('h2').text()).toBe('Stats');
  });

  it('draws no heading area without a heading slot', () => {
    expect(mount(UiCard).find('.ui-card__heading').exists()).toBe(false);
  });

  it.each(['accent', 'highlight'] as const)('has a %s variant', (variant) => {
    expect(mount(UiCard, { props: { variant } }).classes()).toContain(`ui-card--${variant}`);
  });
});
