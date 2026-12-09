// Also runs in Chromium, WebKit and Firefox (`pnpm --filter @game/engine test:browser`), so it
// must not use Node APIs.
import { describe, expect, it } from 'vitest';

import { GENERATOR_VERSION, encodeCode, generate } from '../../src/index.js';
import goldenJson from './generate.json' with { type: 'json' };
import { GOLDEN_CASES } from './generateCases.js';
import type { GoldenEntry } from './generateCases.js';

// JSON widens `tier` to string; the "lists the same inputs" test checks the params against GOLDEN_CASES.
const goldens = goldenJson as GoldenEntry[];

const CHANGED_MESSAGE =
  'Generator output changed. If intentional: bump GENERATOR_VERSION in src/version.ts, ' +
  'run golden:update, and note it in CHANGELOG.md.';
const STALE_MESSAGE =
  'generate.json was written by another GENERATOR_VERSION. Run golden:update ' +
  '(see the generator-version-bump skill) and note the bump in CHANGELOG.md.';

describe('generate goldens', () => {
  it('lists the same inputs as the case list, 40 of them', () => {
    expect(goldens.map(({ seed, params }) => ({ seed, params }))).toEqual(GOLDEN_CASES);
    expect(goldens).toHaveLength(40);
  });

  it('was written by the current GENERATOR_VERSION', () => {
    const versions = goldens.map((entry) => entry.generatorVersion);

    expect(versions, STALE_MESSAGE).toEqual(versions.map(() => GENERATOR_VERSION));
  });

  it.each(
    goldens.map(
      (entry) => [`${entry.params.tier} ${entry.params.size} ${entry.seed}`, entry] as const,
    ),
  )('reproduces %s', (_name, entry) => {
    const result = generate(entry.seed, entry.params);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    const { puzzle, solution, grade } = result.value;
    const actual = {
      code: encodeCode(puzzle),
      solution: solution.map((kept) => (kept ? '1' : '0')).join(''),
      tier: grade.tier,
      score: grade.score,
      generatorVersion: result.value.generatorVersion,
    };
    const { code, solution: expectedSolution, tier, score, generatorVersion } = entry;

    expect(actual, CHANGED_MESSAGE).toEqual({
      code,
      solution: expectedSolution,
      tier,
      score,
      generatorVersion,
    });
  });
});
