import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, nextTick, ref } from 'vue';

import ModalDialog from './ModalDialog.vue';

const Host = defineComponent({
  components: { ModalDialog },
  setup() {
    return { isOpen: ref(false) };
  },
  template: `
    <button type="button" id="opener" @click="isOpen = true">Open</button>
    <ModalDialog v-if="isOpen" labelledBy="title" @close="isOpen = false">
      <h2 id="title">Title</h2>
    </ModalDialog>
  `,
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('ModalDialog', () => {
  it('opens as a modal dialog', async () => {
    const wrapper = mount(Host, { attachTo: document.body });

    await wrapper.get('#opener').trigger('click');

    expect(document.querySelector('dialog')?.hasAttribute('open')).toBe(true);
  });

  it('gives focus back to the element that opened it when it is removed', async () => {
    const wrapper = mount(Host, { attachTo: document.body });
    const opener = wrapper.get<HTMLButtonElement>('#opener').element;
    opener.focus();
    await wrapper.get('#opener').trigger('click');

    wrapper.getComponent(ModalDialog).vm.$emit('close');
    await nextTick();

    expect(document.querySelector('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });
});
