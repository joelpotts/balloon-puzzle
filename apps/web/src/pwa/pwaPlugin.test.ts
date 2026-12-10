import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { fillServiceWorker } from '../../pwaPlugin';

const TEMPLATE = readFileSync(resolve(import.meta.dirname, '../sw/sw.js'), 'utf8');

describe('fillServiceWorker', () => {
  it('fills the real template with the precache list and the build hash', () => {
    const script = fillServiceWorker(TEMPLATE, ['/index.html', '/assets/app.js'], 'abc123');

    expect(script).toContain('const PRECACHE_URLS = ["/index.html","/assets/app.js"];');
    expect(script).toContain("const BUILD_HASH = 'abc123';");
    expect(script).not.toContain('__PRECACHE_URLS__');
    expect(script).not.toContain('__BUILD_HASH__');
  });

  it('throws when a placeholder is missing, instead of shipping a worker that caches nothing', () => {
    const reformatted = TEMPLATE.replace(
      '/* __PRECACHE_URLS__ */ []',
      '/* __PRECACHE_URLS__ */ [ ]',
    );

    expect(() => fillServiceWorker(reformatted, [], 'abc123')).toThrow(/__PRECACHE_URLS__/);
  });
});
