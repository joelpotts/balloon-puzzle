# BP-16 · Golden and cross-runtime determinism tests

| Field | Value |
|---|---|
| Milestone | M3 |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-07, BP-15, BP-39 |
| Plan refs | PLAN §8 (Golden and determinism tests), §7.5 (versioning), §3.5 (determinism rules) |

## Goal
Make any accidental change to generator output fail CI loudly, and prove that the engine produces bit-identical results in Node, Chromium, WebKit and Firefox.

## Scope

### 1. Generator goldens (`packages/engine/test/golden/generate.json` + `generate.test.ts`)
- 40 entries `{ seed, params } → { code, solution, tier, score, generatorVersion }` spread across sizes 5–12 and all tiers. Skip combinations that BP-15 flagged as too slow or rarely hit.
- A regeneration script `pnpm --filter @game/engine golden:update` rewrites the file. The test prints a clear message on mismatch:
  > "Generator output changed. If intentional: bump GENERATOR_VERSION in src/version.ts, run golden:update, and note it in CHANGELOG.md."
- The test also fails if the file's `generatorVersion` ≠ `GENERATOR_VERSION` (forces the bump to be explicit).

### 2. RNG goldens
Already in BP-03. Reference them here; there's no need to duplicate.

### 3. Daily goldens (`test/golden/daily.test.ts`)
> **Superseded by BP-40 (2026-12-10).** There are no daily files any more. `test/golden/daily.json` pins the share code and grade score of 14 consecutive dates from 2027-01-04 (`golden:update daily` rewrites it), `daily.test.ts` also runs in the three browsers, and a NIGHTLY test generates the first 400 dailies. The text below is history.

- For every file under `apps/web/public/daily/**.json` whose `meta.generatorVersion === GENERATOR_VERSION`: regenerate with `generate(dailySeed(date), dailyParams(date))` and compare the code and solution.
- Skip gracefully while no daily files exist (BP-22 creates them).
- Cap runtime: sample at most 60 files in CI (deterministic sample: every k-th) and all files nightly.

### 4. Cross-runtime
Use **Vitest browser mode** (`@vitest/browser` + the `playwright` provider) for a dedicated `engine-browser` Vitest project, run via the engine script **`test:browser`** (the `generator-version-bump` skill relies on this name). It runs `generate.test.ts` and `rng.test.ts` in Chromium, WebKit and Firefox. Install the Playwright browsers in CI (`pnpm exec playwright install --with-deps`).

## Existing code (as built in BP-15)
- `generate(seed, params, hooks?)` in `packages/engine/src/generator/generate.ts`, exported from `@game/engine` with `GenerateParams`, `Generated` (incl. `debug`), `GenerateHooks`, `GenerateDebug`, `RejectionReason`. `GENERATOR_VERSION` is still 1: these goldens freeze version 1.
- Keep the CI golden set fast: 11×11 and 12×12 **easy/medium** take seconds and up to ~1,900 attempts (BP-15 sweep); prefer sizes ≤ 10 for easy/medium and 12×12 only for hard/expert.
- Cross-process determinism is already tested by spawning `node --import scripts/tsResolveHook.mjs`; reuse that pattern.

## Acceptance criteria
- [ ] Changing one profile weight in BP-14 makes the golden test fail with the message above (verify locally and revert).
- [ ] Browser-mode project passes in all three browsers in CI. Total golden runtime in CI is < 2 min.
- [ ] `CHANGELOG.md` is created at the repo root with a "Generator versions" section (v1 = initial).
- [ ] The README conventions about bumping `GENERATOR_VERSION` link to this test.

## As built
- `test/golden/generateCases.ts` lists the 40 inputs (easy 5–10, medium 5–12, hard 8–12, expert 10–12), `generate.json` holds the outputs, `scripts/updateGolden.ts` (run by `golden:update`) rewrites them.
- `packages/engine/vitest.browser.config.ts` is the `engine-browser` project (not in the root `projects`, so `pnpm test` stays fast); `pnpm --filter @game/engine test:browser` runs `generate.test.ts` and `rng.test.ts` in Chromium, WebKit and Firefox.
- PLAN §8 said "a test page through Playwright"; it now describes Vitest browser mode, as this story does.
- No README exists yet; the bump rule is linked from CLAUDE.md, PLAN §7.5, CHANGELOG.md and the skill.
