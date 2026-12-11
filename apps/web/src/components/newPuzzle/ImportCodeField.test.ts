import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import { EXAMPLE5_CODE } from '../board/testHelpers';
import { setUpMotion } from '../ui/uiTestHelpers';
import ImportCodeField from './ImportCodeField.vue';

async function mountField() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/p/:code', component: { template: '<div />' } },
    ],
  });
  await router.push('/');
  const wrapper = mount(ImportCodeField, { global: { plugins: [router] } });
  return { wrapper, router };
}

beforeEach(() => setUpMotion());

describe('ImportCodeField', () => {
  it.each([
    ['a bare code', EXAMPLE5_CODE],
    ['a hash link', `/#/p/${EXAMPLE5_CODE}`],
    ['a full URL', `https://example.com/#/p/${EXAMPLE5_CODE}`],
  ])('opens the puzzle for %s', async (_name, text) => {
    const { wrapper, router } = await mountField();

    await wrapper.get('input').setValue(text);
    await wrapper.get('form').trigger('submit');
    await router.isReady();
    await new Promise((resolve) => setTimeout(resolve));

    expect(router.currentRoute.value.fullPath).toBe(`/p/${EXAMPLE5_CODE}`);
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it('shows an inline error for garbage and stays on the page', async () => {
    const { wrapper, router } = await mountField();

    await wrapper.get('input').setValue('not a puzzle!');
    await wrapper.get('form').trigger('submit');

    const alert = wrapper.get('[role="alert"]');
    expect(alert.text()).toBe("That isn't a puzzle code or share link.");
    expect(wrapper.get('input').attributes('aria-invalid')).toBe('true');
    expect(wrapper.get('input').attributes('aria-describedby')).toBe(alert.attributes('id'));
    expect(router.currentRoute.value.fullPath).toBe('/');
  });

  it('asks mobile keyboards for a URL field without autocorrect', async () => {
    const { wrapper } = await mountField();

    const input = wrapper.get('input');
    expect(input.attributes('inputmode')).toBe('url');
    expect(input.attributes('autocorrect')).toBe('off');
    expect(input.attributes('autocapitalize')).toBe('off');
  });
});
