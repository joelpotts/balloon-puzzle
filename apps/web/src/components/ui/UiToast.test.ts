import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import UiToast from './UiToast.vue';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('UiToast', () => {
  it('shows the message in a status region', () => {
    const wrapper = mount(UiToast, { props: { message: 'Copied!' } });

    expect(wrapper.get('[role="status"]').text()).toBe('Copied!');
  });

  it('asks to be dismissed after the duration', () => {
    const wrapper = mount(UiToast, { props: { message: 'Copied!', durationMs: 1500 } });

    vi.advanceTimersByTime(1499);
    expect(wrapper.emitted('dismiss')).toBeUndefined();
    vi.advanceTimersByTime(1);

    expect(wrapper.emitted('dismiss')).toHaveLength(1);
  });

  it('starts the clock again when the message changes', async () => {
    const wrapper = mount(UiToast, { props: { message: 'One', durationMs: 1000 } });
    vi.advanceTimersByTime(800);

    await wrapper.setProps({ message: 'Two' });
    vi.advanceTimersByTime(800);

    expect(wrapper.emitted('dismiss')).toBeUndefined();
  });

  it('does not emit after it is removed', () => {
    const wrapper = mount(UiToast, { props: { message: 'Copied!', durationMs: 1000 } });

    wrapper.unmount();
    vi.advanceTimersByTime(2000);

    expect(wrapper.emitted('dismiss')).toBeUndefined();
  });
});
