import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, nextTick, ref } from 'vue';

import UiSheet from './UiSheet.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const Host = defineComponent({
  components: { UiSheet },
  setup() {
    return { isOpen: ref(false) };
  },
  template: `
    <button type="button" id="opener" @click="isOpen = true">Open</button>
    <UiSheet v-if="isOpen" modal labelledBy="title" @close="isOpen = false">
      <h2 id="title">Solved</h2>
    </UiSheet>
  `,
});

describe('UiSheet (modal)', () => {
  it('opens as a modal dialog named by its heading', async () => {
    const wrapper = mount(Host, { attachTo: document.body });

    await wrapper.get('#opener').trigger('click');
    const dialog = document.querySelector('dialog');

    expect(dialog?.hasAttribute('open')).toBe(true);
    expect(dialog?.getAttribute('aria-labelledby')).toBe('title');
    expect(dialog?.classList.contains('ui-sheet')).toBe(true);
  });

  it('asks to close on Escape', async () => {
    const wrapper = mount(UiSheet, {
      attachTo: document.body,
      props: { modal: true, labelledBy: 'title' },
      slots: { default: '<h2 id="title">Solved</h2>' },
    });

    wrapper.get('dialog').element.dispatchEvent(new Event('cancel', { cancelable: true }));
    await nextTick();

    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('gives focus back to the opener when it is removed', async () => {
    const wrapper = mount(Host, { attachTo: document.body });
    const opener = wrapper.get<HTMLButtonElement>('#opener').element;
    opener.focus();
    await wrapper.get('#opener').trigger('click');

    wrapper.getComponent(UiSheet).vm.$emit('close');
    await nextTick();

    expect(document.activeElement).toBe(opener);
  });
});

describe('UiSheet (not modal)', () => {
  it('is a plain region named by its heading, not a dialog', () => {
    const wrapper = mount(UiSheet, {
      props: { modal: false, labelledBy: 'hint-title' },
      slots: { default: '<h2 id="hint-title">Hint</h2>' },
    });

    expect((wrapper.element as HTMLElement).tagName).toBe('SECTION');
    expect(wrapper.attributes('aria-labelledby')).toBe('hint-title');
    expect(wrapper.find('dialog').exists()).toBe(false);
  });

  it('asks to close on Escape', async () => {
    const wrapper = mount(UiSheet, { props: { modal: false, labelledBy: 'hint-title' } });

    await wrapper.trigger('keydown', { key: 'Escape' });

    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('has a highlight variant', () => {
    const wrapper = mount(UiSheet, {
      props: { modal: false, labelledBy: 'x', variant: 'highlight' },
    });

    expect(wrapper.classes()).toContain('ui-sheet--highlight');
  });
});

describe('UiSheet (plain region)', () => {
  it('is named by its heading by default', () => {
    const wrapper = mount(UiSheet, {
      props: { modal: false, labelledBy: 'title' },
      slots: { default: '<h2 id="title">Next step</h2>' },
    });

    expect(wrapper.get('section').attributes('aria-labelledby')).toBe('title');
    expect(wrapper.get('section').attributes('aria-label')).toBeUndefined();
  });

  it('uses a fixed label instead of the heading when given one', () => {
    const wrapper = mount(UiSheet, {
      props: { modal: false, labelledBy: 'title', label: 'Hint' },
      slots: { default: '<h2 id="title">Next step</h2>' },
    });

    expect(wrapper.get('section').attributes('aria-label')).toBe('Hint');
    expect(wrapper.get('section').attributes('aria-labelledby')).toBeUndefined();
  });

  it('asks to close on Escape', async () => {
    const wrapper = mount(UiSheet, {
      props: { modal: false, labelledBy: 'title' },
      slots: { default: '<button type="button">Got it</button>' },
    });

    await wrapper.get('button').trigger('keydown', { key: 'Escape' });

    expect(wrapper.emitted('close')).toHaveLength(1);
  });
});
