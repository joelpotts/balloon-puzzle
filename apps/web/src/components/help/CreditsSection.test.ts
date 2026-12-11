// Needs Node to read PLAN.md and the sources; the web test project has Node types.
import { mount } from '@vue/test-utils';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import CreditsSection from './CreditsSection.vue';

// happy-dom gives `import.meta.url` an http scheme, so the folder comes from `dirname`.
const REPO_ROOT = join(import.meta.dirname, '../../../../..');
const WEB_ROOT = join(REPO_ROOT, 'apps/web');
const ORIGINAL_URL = 'https://www.nikoli.co.jp/en/puzzles/tilepaint/';

/**
 * The credit blockquote of PLAN §13.3 as plain text: the same three lines BP-18's
 * `packages/engine/test/readme.test.ts` checks both READMEs against, without the `**` marks.
 */
function readPlanCredit(): string {
  const plan = readFileSync(join(REPO_ROOT, 'PLAN.md'), 'utf8');
  const section = plan.slice(plan.indexOf('### 13.3 Attribution'));
  const quoted = section
    .split('\n')
    .filter((line) => line.startsWith('> '))
    .slice(0, 3);
  if (quoted.length !== 3) {
    throw new Error('PLAN.md §13.3 no longer has a three-line credit blockquote');
  }
  return quoted.map((line) => line.slice(2).replaceAll('**', '')).join(' ');
}

function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

describe('CreditsSection', () => {
  it('carries the credit text of PLAN §13.3 word for word', () => {
    const wrapper = mount(CreditsSection);
    const shown = collapseWhitespace(wrapper.get('.credit-text').text());

    expect(shown).toBe(collapseWhitespace(readPlanCredit()));
  });

  it('links to the original with a plain new-tab link', () => {
    const wrapper = mount(CreditsSection);
    const link = wrapper.get(`a[href="${ORIGINAL_URL}"]`);

    expect(link.attributes('target')).toBe('_blank');
    expect(link.attributes('rel')).toBe('noopener noreferrer');
  });

  it('links to Puzzled Pint with a plain new-tab link', () => {
    const wrapper = mount(CreditsSection);
    const link = wrapper.get('a[href="https://puzzledpint.org/"]');

    expect(link.attributes('target')).toBe('_blank');
    expect(link.attributes('rel')).toBe('noopener noreferrer');
  });

  it('links to the licenses file and says there are no sound files to license', () => {
    const wrapper = mount(CreditsSection);

    expect(wrapper.html()).toContain('licenses.txt"');
    expect(wrapper.text()).toContain('no third-party sound files');
  });
});

describe('product naming (PLAN §13.3)', () => {
  it('uses "Tilepaint" and "Nikoli" only in the credits', () => {
    const sources = [
      ...listFiles(join(WEB_ROOT, 'src')).filter((path) => !path.endsWith('.test.ts')),
      join(WEB_ROOT, 'index.html'),
    ];
    const offenders = sources.filter(
      (path) =>
        !path.endsWith('CreditsSection.vue') &&
        /tilepaint|nikoli/i.test(readFileSync(path, 'utf8')),
    );

    expect(offenders).toEqual([]);
  });

  it('loads nothing from nikoli.co.jp except the credit link', () => {
    const source = readFileSync(join(WEB_ROOT, 'src/components/help/CreditsSection.vue'), 'utf8');
    const mentions = source.match(/nikoli\.co\.jp/g) ?? [];

    expect(mentions).toHaveLength(1);
    expect(source).not.toMatch(/<(img|iframe|link|source|video|audio)\b/);
  });
});
