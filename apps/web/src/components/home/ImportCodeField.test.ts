import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import { EXAMPLE5_CODE } from '../board/testHelpers';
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

    expect(wrapper.get('[role="alert"]').text()).toContain("isn't a valid");
    expect(wrapper.get('input').attributes('aria-invalid')).toBe('true');
    expect(router.currentRoute.value.fullPath).toBe('/');
  });
});
