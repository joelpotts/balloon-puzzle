// `pnpm daily:build` (BP-22, PLAN.md §7.2): tops up the daily files with the built CLI, from the
// first date that has no file up to today + 120 days. Running it twice in a row writes nothing the
// second time. Run from the repo root (build the CLI first; the package script does):
//
//   node --import ./scripts/tsResolveHook.mjs scripts/dailyBuild.ts [--dir <path>] [--today <d>] [--ahead <days>]
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { DAILY_EPOCH, addDays, isIsoDate } from '../packages/engine/src/index.js';
import { listDailyDates } from '../packages/cli/src/dailyManifest.js';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const CLI_PATH = resolve(REPO_ROOT, 'packages/cli/dist/main.js');
const DEFAULT_DAILY_DIR = 'apps/web/public/daily';
const DEFAULT_AHEAD_DAYS = 120;
const ISO_DATE_LENGTH = 10;

function fail(message: string): never {
  console.error(`dailyBuild: ${message}`);
  process.exit(2);
}

const { values } = parseArgs({
  options: {
    dir: { type: 'string' },
    today: { type: 'string' },
    ahead: { type: 'string' },
  },
});
const dailyDir = resolve(REPO_ROOT, values.dir ?? DEFAULT_DAILY_DIR);
const today = values.today ?? new Date().toISOString().slice(0, ISO_DATE_LENGTH);
const aheadDays = Number(values.ahead ?? DEFAULT_AHEAD_DAYS);
if (!isIsoDate(today) || !Number.isInteger(aheadDays) || aheadDays < 0) {
  fail('--today must be YYYY-MM-DD and --ahead a whole number of days');
}

const existingDates = new Set(await listDailyDates(dailyDir));
let firstMissing = DAILY_EPOCH;
while (existingDates.has(firstMissing)) {
  firstMissing = addDays(firstMissing, 1);
}
const lastWanted = addDays(today, aheadDays);

if (firstMissing > lastWanted) {
  console.log(`daily files are up to date (last wanted ${lastWanted})`);
  process.exit(0);
}
const run = spawnSync(
  process.execPath,
  [CLI_PATH, 'daily', '--from', firstMissing, '--to', lastWanted, '--out', dailyDir],
  { stdio: 'inherit' },
);
process.exit(run.status ?? 1);
