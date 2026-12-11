// The engine test tsconfig has no Node types; this file needs them to read the docs.
/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import * as api from '../src/index.js';
import { createRng, encodeCode } from '../src/index.js';
import example5Json from './fixtures/example5.json' with { type: 'json' };
import { example5 } from './fixtures/example5.js';

function readRepoFile(relativePath: string): string {
  return readFileSync(fileURLToPath(new URL(`../../../${relativePath}`, import.meta.url)), 'utf8');
}

const PLAN = readRepoFile('PLAN.md');
const ENGINE_README = readRepoFile('packages/engine/README.md');
const ROOT_README = readRepoFile('README.md');

/** The credit blockquote of PLAN §13.3, exactly as written there (lines joined with `\n`). */
function readPlanCredit(): string {
  const section = PLAN.slice(PLAN.indexOf('### 13.3 Attribution'));
  const quoted = section
    .split('\n')
    .filter((line) => line.startsWith('> '))
    .slice(0, 3);
  if (quoted.length !== 3) {
    throw new Error('PLAN.md §13.3 no longer has a three-line credit blockquote');
  }
  return quoted.join('\n');
}

describe('credit text', () => {
  it.each([
    ['packages/engine/README.md', ENGINE_README],
    ['README.md', ROOT_README],
  ])('is in %s word for word as in PLAN §13.3', (_name, readme) => {
    expect(readme).toContain(readPlanCredit());
  });
});

describe('engine README', () => {
  it('mentions every runtime export of the public API', () => {
    const missing = Object.keys(api).filter((name) => !ENGINE_README.includes(`\`${name}`));

    expect(missing).toEqual([]);
  });

  it('shows the puzzle JSON of test/fixtures/example5.json', () => {
    const match = /<!-- example-json:begin -->\s*```json\n([\s\S]*?)```/.exec(ENGINE_README);

    expect(JSON.parse(match?.[1] ?? 'null')).toEqual(example5Json);
  });

  it('gives the share-code test vector of the worked example', () => {
    expect(encodeCode(example5)).toBe('AQUFEBEAGACANCFCNDIt');
    expect(ENGINE_README).toContain('01 05 05 10 11 00 18 00 80 34 21 42 34 32 2d');
    expect(ENGINE_README).toContain('AQUFEBEAGACANCFCNDIt');
  });

  it('gives RNG reference values that src/rng.ts reproduces', () => {
    const firstFour = (seed: string): string => {
      const rng = createRng(seed);
      return [rng.nextU32(), rng.nextU32(), rng.nextU32(), rng.nextU32()].join(', ');
    };
    const rngA = createRng('a');
    const ints = Array.from({ length: 6 }, () => rngA.int(10)).join(', ');
    const weights = [
      { item: 'x', weight: 1 },
      { item: 'y', weight: 3 },
      { item: 'z', weight: 0 },
      { item: 'w', weight: 2 },
    ];
    const rngW = createRng('a');
    const picks = Array.from({ length: 6 }, () => rngW.weighted(weights)).join(', ');
    const fork = createRng('a').fork('tiling#1');

    expect(ENGINE_README).toContain(`\`${firstFour('')}\``);
    expect(ENGINE_README).toContain(`\`${firstFour('a')}\``);
    expect(ENGINE_README).toContain(`\`${ints}\``);
    expect(ENGINE_README).toContain(
      `\`[${createRng('a').shuffle([0, 1, 2, 3, 4, 5, 6, 7]).join(', ')}]\``,
    );
    expect(ENGINE_README).toContain(`\`${picks}\``);
    expect(ENGINE_README).toContain(`\`${fork.nextU32()}, ${fork.nextU32()}\``);
  });
});
