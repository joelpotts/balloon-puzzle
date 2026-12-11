import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import StatusCard from './StatusCard.vue';

describe('StatusCard', () => {
  it('shows the focused piece first, as "Focused: {label}"', () => {
    const wrapper = mount(StatusCard, {
      props: { focusedLabel: 'Piece, 2 wide by 2 tall, undecided', text: 'Removed.' },
    });

    expect(wrapper.text()).toBe('Focused: Piece, 2 wide by 2 tall, undecided');
  });

  it('shows the last announcement when no piece has keyboard focus', () => {
    const wrapper = mount(StatusCard, {
      props: { focusedLabel: null, text: 'Removed. Row 2: ok' },
    });

    expect(wrapper.text()).toBe('Removed. Row 2: ok');
  });

  it('is hidden from screen readers and is not a live region', () => {
    const wrapper = mount(StatusCard, { props: { focusedLabel: null, text: 'Removed.' } });

    expect(wrapper.attributes('aria-hidden')).toBe('true');
    expect(wrapper.find('[aria-live]').exists()).toBe(false);
    expect(wrapper.find('[role]').exists()).toBe(false);
  });

  it('draws no card while there is nothing to say', () => {
    const wrapper = mount(StatusCard, { props: { focusedLabel: null, text: '' } });

    expect(wrapper.find('.status-card').exists()).toBe(false);
  });
});
