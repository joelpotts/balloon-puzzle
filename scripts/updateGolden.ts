// Dev-only (BP-16, BP-40): rewrites the golden files in packages/engine/test/golden/ from the
// current generator. Run it with `pnpm --filter @game/engine golden:update [generate|daily]`
// (no argument rewrites both), and only through the `generator-version-bump` skill: an
// unexplained change here is a determinism bug.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  GENERATOR_VERSION,
  dailyParams,
  dailySeed,
  encodeCode,
  generate,
} from '../packages/engine/src/index.js';
import { dailyGoldenDates } from '../packages/engine/test/golden/dailyCases.js';
import type { DailyGoldenEntry } from '../packages/engine/test/golden/dailyCases.js';
import { GOLDEN_CASES } from '../packages/engine/test/golden/generateCases.js';
import type { GoldenEntry } from '../packages/engine/test/golden/generateCases.js';

const GENERATE_GOLDEN_PATH = fileURLToPath(
  new URL('../packages/engine/test/golden/generate.json', import.meta.url),
);
const DAILY_GOLDEN_PATH = fileURLToPath(
  new URL('../packages/engine/test/golden/daily.json', import.meta.url),
);
const JSON_INDENT = 2;
const GOALS = ['generate', 'daily'] as const;

function writeGenerateGoldens(): void {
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
  writeFileSync(GENERATE_GOLDEN_PATH, `${JSON.stringify(entries, null, JSON_INDENT)}\n`);
  process.stdout.write(
    `wrote ${entries.length} golden entries (generatorVersion ${GENERATOR_VERSION})\n`,
  );
}

function writeDailyGoldens(): void {
  const entries: DailyGoldenEntry[] = [];
  for (const date of dailyGoldenDates()) {
    const result = generate(dailySeed(date), dailyParams(date));
    if (!result.ok) {
      throw new Error(`Daily golden ${date} failed: ${result.error.message}`);
    }
    entries.push({
      date,
      code: encodeCode(result.value.puzzle),
      score: result.value.grade.score,
      generatorVersion: GENERATOR_VERSION,
    });
  }
  writeFileSync(DAILY_GOLDEN_PATH, `${JSON.stringify(entries, null, JSON_INDENT)}\n`);
  process.stdout.write(`wrote ${entries.length} daily golden entries\n`);
}

const goal = process.argv[2];
if (goal !== undefined && !GOALS.some((known) => known === goal)) {
  throw new Error(`Unknown golden "${goal}". Use one of: ${GOALS.join(', ')} (or none for both).`);
}
if (goal === undefined || goal === 'generate') {
  writeGenerateGoldens();
}
if (goal === undefined || goal === 'daily') {
  writeDailyGoldens();
}
