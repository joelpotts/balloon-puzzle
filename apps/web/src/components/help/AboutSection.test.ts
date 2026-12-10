// Needs Node to read PLAN.md; the web test project has Node types.
import { mount } from '@vue/test-utils';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ref } from 'vue';

import { THEME_KEY } from '../../composables/useTheme';
import { balloonsTheme } from '../../themes/balloons';
import { plainTheme } from '../../themes/plain';
import type { Theme } from '../../themes/types';
import AboutSection from './AboutSection.vue';

// happy-dom gives `import.meta.url` an http scheme, so the folder comes from `dirname`.
const REPO_ROOT = join(import.meta.dirname, '../../../../..');
const APP_TITLE_PLACEHOLDER = '{appTitle}';
const CUSTOM_TITLE_THEME: Theme = {
  ...plainTheme,
  strings: { ...plainTheme.strings, appTitle: 'Test app' },
};

/** The two paragraphs of the PLAN §13.4 blockquote, with `{appTitle}` still in them. */
function readPlanParagraphs(): string[] {
  const plan = readFileSync(join(REPO_ROOT, 'PLAN.md'), 'utf8');
  const section = plan.slice(plan.indexOf('### 13.4 AI-assistance disclosure'));
  const paragraphs = section
    .split('\n')
    .filter((line) => line.startsWith('>'))
    .map((line) => line.slice(1).trim())
    .filter((text) => text.length > 0)
    .slice(0, 2);
  if (paragraphs.length !== 2) {
    throw new Error('PLAN.md §13.4 no longer has a two-paragraph blockquote');
  }
  return paragraphs;
}

function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function mountWithTheme(theme: Theme) {
  return mount(AboutSection, {
    global: { provide: { [THEME_KEY as symbol]: ref<Theme | null>(theme) } },
  });
}

describe('AboutSection', () => {
  it.each([
    ['balloons', balloonsTheme],
    ['plain', plainTheme],
    ['custom title', CUSTOM_TITLE_THEME],
  ])('carries the PLAN §13.4 text with the %s theme title', (_name, theme) => {
    const wrapper = mountWithTheme(theme);
    const expected = readPlanParagraphs().map((paragraph) =>
      collapseWhitespace(paragraph.replaceAll(APP_TITLE_PLACEHOLDER, theme.strings.appTitle)),
    );

    const shown = wrapper.findAll('p').map((paragraph) => collapseWhitespace(paragraph.text()));

    expect(shown).toEqual(expected);
  });

  it('has a level-2 heading "About this app", as Credits does', () => {
    const wrapper = mountWithTheme(plainTheme);

    expect(wrapper.get('h2').text()).toBe('About this app');
    expect(wrapper.get('section').attributes('aria-labelledby')).toBe('about-title');
  });

  it('contains no links, images or embedded content', () => {
    const wrapper = mountWithTheme(plainTheme);

    expect(wrapper.findAll('a, img, iframe, source, video, audio, link')).toHaveLength(0);
  });

  it('does not name an AI vendor or model', () => {
    const wrapper = mountWithTheme(plainTheme);

    expect(wrapper.text()).not.toMatch(/claude|anthropic|openai|gpt|gemini|copilot|llama/i);
  });
});
