// The engine test tsconfig has no Node types; this file needs them to read the README.
/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it, vi } from 'vitest';

import * as api from '../src/index.js';

const README_PATH = fileURLToPath(new URL('../README.md', import.meta.url));
const QUICK_START_PATTERN =
  /<!-- quick-start:begin -->\s*```js\n([\s\S]*?)```\s*<!-- quick-start:end -->/;
const ASSERT_IMPORT = "import assert from 'node:assert/strict';";
const ENGINE_IMPORT_PATTERN = /import \{([^}]*)\} from '@game\/engine';/;

/** The README's quick-start code, with its two imports turned into plain parameters. */
function readQuickStart(): string {
  const match = QUICK_START_PATTERN.exec(readFileSync(README_PATH, 'utf8'));
  if (!match?.[1]) {
    throw new Error('README.md has no quick-start block between its quick-start markers');
  }
  const code = match[1];
  if (!code.includes(ASSERT_IMPORT) || !ENGINE_IMPORT_PATTERN.test(code)) {
    throw new Error('The quick start must import `assert` and the engine in the documented form');
  }
  return code.replace(ASSERT_IMPORT, '').replace(ENGINE_IMPORT_PATTERN, 'const {$1} = api;');
}

describe('README quick start', () => {
  it('runs as written and every assertion in it holds', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    // Running the README's own code is the whole point of this test, so eval-like use is intended.
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const run = new Function('assert', 'api', 'console', readQuickStart()) as (
      ...args: unknown[]
    ) => void;

    expect(() => {
      run(assert, api, console);
    }).not.toThrow();

    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});
