import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, useTemplateRef } from 'vue';

import { useRemainingHeight } from './useRemainingHeight';

const Probe = defineComponent({
  setup() {
    const target = useTemplateRef<HTMLElement>('target');
    const heightPx = useRemainingHeight(target);
    return () =>
      h('div', { style: 'padding-bottom: 16px' }, [
        h('section', { ref: 'target' }, String(heightPx.value)),
      ]);
  },
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useRemainingHeight', () => {
  it('is the window height below the element, less the parent padding', async () => {
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(640);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 80,
    } as DOMRect);

    const wrapper = mount(Probe, { attachTo: document.body });
    await nextTick();

    // 640 - 80 - 16
    expect(wrapper.text()).toBe('544');
  });
});
