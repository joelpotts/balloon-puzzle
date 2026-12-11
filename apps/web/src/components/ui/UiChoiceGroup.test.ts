import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, ref } from 'vue';
import type { PropType } from 'vue';

import { useSettingsStore } from '../../stores/settingsStore';
import type { ChoiceOption } from './choiceOption';
import UiChoiceGroup from './UiChoiceGroup.vue';
import { setUpMotion } from './uiTestHelpers';

const OPTIONS: ChoiceOption<string>[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium', disabled: true, disabledReason: 'Needs a bigger board' },
  { value: 'hard', label: 'Hard', description: 'Fewer clues' },
];

const Host = defineComponent({
  components: { UiChoiceGroup },
  props: {
    initial: { type: String, required: true },
    options: { type: Array as PropType<ChoiceOption<string>[]>, required: true },
  },
  setup(props) {
    return { value: ref(props.initial) };
  },
  template: '<UiChoiceGroup v-model="value" :options="options" labelledBy="group-label" />',
});

/** Mounts the group inside a host whose `v-model` follows the emitted updates. */
function mountTracked(modelValue = 'easy', options = OPTIONS): VueWrapper {
  return mount(Host, { attachTo: document.body, props: { initial: modelValue, options } });
}

/** The values the group asked to select, in order. */
function updates(wrapper: VueWrapper): unknown[][] {
  return wrapper.getComponent(UiChoiceGroup).emitted<unknown[]>('update:modelValue') ?? [];
}

function radios(wrapper: VueWrapper) {
  return wrapper.findAll('[role="radio"]');
}

beforeEach(() => setUpMotion());
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('UiChoiceGroup', () => {
  it('is a radio group named by its label, with one radio per option', () => {
    const wrapper = mountTracked();

    expect(wrapper.attributes('role')).toBe('radiogroup');
    expect(wrapper.attributes('aria-labelledby')).toBe('group-label');
    expect(radios(wrapper).map((radio) => radio.text())).toEqual([
      'Easy',
      'MediumNeeds a bigger board',
      'HardFewer clues',
    ]);
  });

  it('marks only the selected option as checked', () => {
    const wrapper = mountTracked('hard');

    expect(radios(wrapper).map((radio) => radio.attributes('aria-checked'))).toEqual([
      'false',
      'false',
      'true',
    ]);
  });

  it('has one tab stop: the selected option', () => {
    const wrapper = mountTracked('hard');

    expect(radios(wrapper).map((radio) => radio.attributes('tabindex'))).toEqual(['-1', '-1', '0']);
  });

  it('puts the tab stop on the first enabled option when nothing is selected', () => {
    const wrapper = mountTracked('none');

    expect(radios(wrapper).map((radio) => radio.attributes('tabindex'))).toEqual(['0', '-1', '-1']);
  });

  it('selects an option on click', async () => {
    const wrapper = mountTracked();

    await radios(wrapper)[2]!.trigger('click');

    expect(updates(wrapper)).toEqual([['hard']]);
  });

  it('moves and selects with the arrow keys, skipping disabled options', async () => {
    const wrapper = mountTracked();

    await radios(wrapper)[0]!.trigger('keydown', { key: 'ArrowRight' });

    expect(updates(wrapper)).toEqual([['hard']]);
    expect(document.activeElement).toBe(radios(wrapper)[2]!.element);
  });

  it('wraps round at both ends', async () => {
    const wrapper = mountTracked('hard');

    await radios(wrapper)[2]!.trigger('keydown', { key: 'ArrowDown' });
    expect(updates(wrapper)).toEqual([['easy']]);

    await radios(wrapper)[0]!.trigger('keydown', { key: 'ArrowLeft' });
    expect(updates(wrapper)[1]).toEqual(['hard']);
  });

  it('jumps to the first and last enabled option with Home and End', async () => {
    const wrapper = mountTracked('easy');

    await radios(wrapper)[0]!.trigger('keydown', { key: 'End' });
    expect(updates(wrapper)).toEqual([['hard']]);

    await radios(wrapper)[2]!.trigger('keydown', { key: 'Home' });
    expect(updates(wrapper)[1]).toEqual(['easy']);
  });

  it('ignores other keys', async () => {
    const wrapper = mountTracked();

    await radios(wrapper)[0]!.trigger('keydown', { key: 'a' });

    expect(updates(wrapper)).toEqual([]);
  });

  it('does not select a disabled option and exposes it as disabled', async () => {
    const wrapper = mountTracked();
    const disabled = radios(wrapper)[1]!;

    await disabled.trigger('click');

    expect(disabled.attributes('aria-disabled')).toBe('true');
    expect(updates(wrapper)).toEqual([]);
  });

  it('shows the reason a disabled option is unavailable and ties it to the option', () => {
    const wrapper = mountTracked();
    const disabled = radios(wrapper)[1]!;
    const reasonId = disabled.attributes('aria-describedby') ?? '';

    expect(wrapper.get(`[id="${reasonId}"]`).text()).toBe('Needs a bigger board');
  });

  it('marks disabled options as striped only when unavailableStyle is striped', () => {
    const plain = mount(UiChoiceGroup, {
      props: { options: OPTIONS, modelValue: 'easy', labelledBy: 'group-label' },
    });
    const striped = mount(UiChoiceGroup, {
      props: {
        options: OPTIONS,
        modelValue: 'easy',
        labelledBy: 'group-label',
        unavailableStyle: 'striped',
      },
    });

    expect(plain.findAll('.ui-choice--striped')).toHaveLength(0);
    expect(striped.findAll('.ui-choice--striped')).toHaveLength(1);
    expect(striped.findAll('[role="radio"]')[1]!.classes()).toContain('ui-choice--striped');
  });

  it('describes an enabled option by its description', () => {
    const wrapper = mountTracked();
    const hard = radios(wrapper)[2]!;

    expect(wrapper.get(`[id="${hard.attributes('aria-describedby') ?? ''}"]`).text()).toBe(
      'Fewer clues',
    );
  });

  it('never gives the tab stop to a disabled selected option', () => {
    const wrapper = mountTracked('medium');

    expect(radios(wrapper).map((radio) => radio.attributes('tabindex'))).toEqual(['0', '-1', '-1']);
  });

  it('works with numbers as values', async () => {
    const wrapper = mount(UiChoiceGroup, {
      props: {
        options: [
          { value: 5, label: '5×5' },
          { value: 6, label: '6×6' },
        ],
        modelValue: 5,
        labelledBy: 'size',
      },
    });

    await wrapper.findAll('[role="radio"]')[1]!.trigger('click');

    expect(updates(wrapper)).toEqual([[6]]);
  });

  it('draws an option through the option slot', () => {
    const wrapper = mount(UiChoiceGroup, {
      props: { options: OPTIONS, modelValue: 'easy', labelledBy: 'g' },
      slots: { option: '<template #option="{ option }"><i>{{ option.label }}!</i></template>' },
    });

    expect(wrapper.findAll('i').map((item) => item.text())).toEqual(['Easy!', 'Medium!', 'Hard!']);
  });

  it('sets the column count as a CSS variable', () => {
    const wrapper = mount(UiChoiceGroup, {
      props: { options: OPTIONS, modelValue: 'easy', labelledBy: 'g', columns: 3 },
    });

    expect(wrapper.attributes('style')).toContain('--ui-columns: 3');
  });

  it('removes press movement when motion is reduced', () => {
    useSettingsStore().settings.reducedMotion = 'on';
    const wrapper = mountTracked();

    expect(radios(wrapper)[0]!.classes()).toContain('ui-choice--still');
  });
});
