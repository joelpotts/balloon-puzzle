import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useSettingsStore } from '../../stores/settingsStore';
import UiButton from './UiButton.vue';
import UiIconButton from './UiIconButton.vue';
import { setUpMotion } from './uiTestHelpers';

beforeEach(() => setUpMotion());
afterEach(() => vi.unstubAllGlobals());

describe('UiButton', () => {
  it('is a plain button with the default variant and size', () => {
    const wrapper = mount(UiButton, { slots: { default: 'Go' } });

    expect((wrapper.element as HTMLElement).tagName).toBe('BUTTON');
    expect(wrapper.attributes('type')).toBe('button');
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['ui-button--default', 'ui-button--h48']),
    );
    expect(wrapper.text()).toBe('Go');
  });

  it.each(['primary', 'ink', 'highlight'] as const)('has a %s variant', (variant) => {
    expect(mount(UiButton, { props: { variant } }).classes()).toContain(`ui-button--${variant}`);
  });

  it.each([44, 48, 52, 56] as const)('has a %s px size', (size) => {
    expect(mount(UiButton, { props: { size } }).classes()).toContain(`ui-button--h${size}`);
  });

  it('shows the icon slot hidden from screen readers', () => {
    const wrapper = mount(UiButton, { slots: { default: 'Share', icon: '<svg />' } });

    expect(wrapper.get('.ui-button__icon').attributes('aria-hidden')).toBe('true');
  });

  it('sets the disabled attribute and does not emit click when disabled', async () => {
    const wrapper = mount(UiButton, { props: { disabled: true } });

    await wrapper.trigger('click');

    expect(wrapper.attributes('disabled')).toBeDefined();
    expect(wrapper.emitted('click')).toBeUndefined();
  });

  it('passes clicks through', async () => {
    const onClick = vi.fn();
    const wrapper = mount(UiButton, { attrs: { onClick } });

    await wrapper.trigger('click');

    expect(onClick).toHaveBeenCalledOnce();
  });

  it('removes hover and press movement when motion is reduced by the setting', () => {
    useSettingsStore().settings.reducedMotion = 'on';

    expect(mount(UiButton).classes()).toContain('ui-button--still');
  });

  it('removes hover and press movement when the system asks for it', () => {
    setUpMotion(true);

    expect(mount(UiButton).classes()).toContain('ui-button--still');
  });

  it('keeps movement when the setting is off, even if the system asks for less', () => {
    setUpMotion(true);
    useSettingsStore().settings.reducedMotion = 'off';

    expect(mount(UiButton).classes()).not.toContain('ui-button--still');
  });
});

describe('UiIconButton', () => {
  it('uses the label as its accessible name', () => {
    const wrapper = mount(UiIconButton, { props: { label: 'Close' }, slots: { default: '×' } });

    expect(wrapper.attributes('aria-label')).toBe('Close');
  });

  it('is a square 44 px button', () => {
    const wrapper = mount(UiIconButton, { props: { label: 'Close' } });

    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['ui-button--icon-only', 'ui-button--h44']),
    );
  });

  it('can be disabled and given a variant', () => {
    const wrapper = mount(UiIconButton, {
      props: { label: 'Close', variant: 'primary', disabled: true },
    });

    expect(wrapper.attributes('disabled')).toBeDefined();
    expect(wrapper.classes()).toContain('ui-button--primary');
  });
});
