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
  it('lists the six rules, numbered, in the balloons words', () => {
    const wrapper = mountWith(balloonsTheme);
    const items = wrapper.findAll('ol li').map((item) => item.text());

    expect(items).toHaveLength(6);
    expect(items[0]).toBe(
      'Balloons fill the whole grid. Each one is a rectangle, 1 to 4 squares on a side.',
    );
    expect(items[1]).toContain('how many of its squares should still have a balloon on them');
    expect(items[3]).toBe("Pop balloons until every number is met exactly. That's the solve.");
    expect(items[4]).toContain('Tap or click to pop a balloon, and again to bring it back.');
    expect(items[5]).toBe(
      'Every puzzle has one answer, and you can always reason your way there. No guessing needed.',
    );
  });

  it('changes its words with the theme', () => {
    const text = mountWith(plainTheme).text();

    expect(text).not.toMatch(/balloon|pop/i);
    expect(text).toContain('Pieces fill the whole grid.');
    expect(text).toContain('Remove pieces until every number is met exactly.');
    expect(text).toContain('Tap or click to remove a piece');
  });

  it('draws the four clue looks with the board clue component and explains each', () => {
    const wrapper = mountWith(balloonsTheme);
    const entries = wrapper.findAll('.legend-entry');

    expect(entries).toHaveLength(4);
    for (const [index, kind] of ['over', 'exact', 'under', 'brokenKept'].entries()) {
      expect(entries[index]?.find('.clue-cell').classes()).toContain(`clue-cell--${kind}`);
    }
    for (const badge of ['−2', '✓', '+1', '!']) {
      expect(wrapper.find('.legend').text()).toContain(badge);
    }
    expect(entries[1]?.find('dd').text()).toBe('Exactly right. This line is done.');
  });

  it('does not hold the keyboard shortcuts any more', () => {
    expect(mountWith(balloonsTheme).find('kbd').exists()).toBe(false);
  });
});
