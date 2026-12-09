// Dev-only (BP-16): rewrites packages/engine/test/golden/generate.json from the current
// generator. Run it with `pnpm --filter @game/engine golden:update`, and only through the
// `generator-version-bump` skill: an unexplained change here is a determinism bug.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { GENERATOR_VERSION, encodeCode, generate } from '../packages/engine/src/index.js';
import { GOLDEN_CASES } from '../packages/engine/test/golden/generateCases.js';
import type { GoldenEntry } from '../packages/engine/test/golden/generateCases.js';

const GOLDEN_PATH = fileURLToPath(
  new URL('../packages/engine/test/golden/generate.json', import.meta.url),
);
const JSON_INDENT = 2;

const entries: GoldenEntry[] = [];
for (const { seed, params } of GOLDEN_CASES) {
  const result = generate(seed, params);
  if (!result.ok) {
    throw new Error(`Golden case ${seed} failed: ${result.error.message}`);
  }
  const { puzzle, solution, grade } = result.value;
  entries.push({
    seed,
    params,
    code: encodeCode(puzzle),
    solution: solution.map((kept) => (kept ? '1' : '0')).join(''),
    tier: grade.tier,
    score: grade.score,
    generatorVersion: GENERATOR_VERSION,
  });
}
writeFileSync(GOLDEN_PATH, `${JSON.stringify(entries, null, JSON_INDENT)}\n`);
process.stdout.write(
  `wrote ${entries.length} golden entries (generatorVersion ${GENERATOR_VERSION})\n`,
);
