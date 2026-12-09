import { mount } from '@vue/test-utils';
import { ref } from 'vue';
import { describe, expect, it } from 'vitest';

import { THEME_KEY } from '../../composables/useTheme';
import { balloonsTheme } from '../../themes/balloons';
import { plainTheme } from '../../themes/plain';
import type { Theme } from '../../themes/types';
import RulesSection from './RulesSection.vue';

function mountWith(theme: Theme) {
  return mount(RulesSection, {
    global: { provide: { [THEME_KEY as symbol]: ref<Theme | null>(theme) } },
  });
}

describe('RulesSection', () => {
  it('uses the theme words and counts squares', () => {
    const text = mountWith(balloonsTheme).text();

    expect(text).toContain('filled with balloons');
    expect(text).toContain('Pop balloons until every number is exactly right');
    expect(text).toContain('how many of its squares must still be covered');
  });

  it('changes its words with the theme', () => {
    const text = mountWith(plainTheme).text();

    expect(text).not.toMatch(/balloon|pop/i);
    expect(text).toContain(`filled with ${plainTheme.strings.pieces}`);
  });

  it('shows every clue badge of the board and the keyboard shortcuts', () => {
    const wrapper = mountWith(balloonsTheme);

    for (const badge of ['−2', '✓', '⚠ +2', '⚠']) {
      expect(wrapper.find('.legend').text()).toContain(badge);
    }
    expect(wrapper.find('kbd').exists()).toBe(true);
  });
});
