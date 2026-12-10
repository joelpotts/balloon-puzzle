import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import UiSwitch from './UiSwitch.vue';
import { setUpMotion } from './uiTestHelpers';

beforeEach(() => setUpMotion());
afterEach(() => vi.unstubAllGlobals());

describe('UiSwitch', () => {
  it('is a switch named by its visible label', () => {
    const wrapper = mount(UiSwitch, { props: { label: 'Show timer', modelValue: false } });
    const labelId = wrapper.attributes('aria-labelledby') ?? '';

    expect(wrapper.attributes('role')).toBe('switch');
    expect(wrapper.get(`[id="${labelId}"]`).text()).toBe('Show timer');
  });

  it('exposes its state with aria-checked and as text', async () => {
    const wrapper = mount(UiSwitch, { props: { label: 'Sound', modelValue: false } });

    expect(wrapper.attributes('aria-checked')).toBe('false');
    expect(wrapper.text()).toContain('Off');

    await wrapper.setProps({ modelValue: true });

    expect(wrapper.attributes('aria-checked')).toBe('true');
    expect(wrapper.text()).toContain('On');
  });

  it('toggles on click', async () => {
    const wrapper = mount(UiSwitch, { props: { label: 'Sound', modelValue: false } });

    await wrapper.trigger('click');

    expect(wrapper.emitted('update:modelValue')).toEqual([[true]]);
  });

  it('describes itself with the description', () => {
    const wrapper = mount(UiSwitch, {
      props: { label: 'Sound', modelValue: false, description: 'Plays when you finish' },
    });
    const descriptionId = wrapper.attributes('aria-describedby') ?? '';

    expect(wrapper.get(`[id="${descriptionId}"]`).text()).toBe('Plays when you finish');
  });

  it('has no description reference without a description', () => {
    const wrapper = mount(UiSwitch, { props: { label: 'Sound', modelValue: false } });

    expect(wrapper.attributes('aria-describedby')).toBeUndefined();
  });

  it('does not toggle when disabled', async () => {
    const wrapper = mount(UiSwitch, {
      props: { label: 'Sound', modelValue: false, disabled: true },
    });

    await wrapper.trigger('click');

    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
  });
});
