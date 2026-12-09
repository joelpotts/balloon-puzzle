# BP-18 · Engine public API surface and README

| Field | Value |
|---|---|
| Milestone | M3 |
| Size | **S** |
| Model | **Sonnet 5.5** |
| Depends on | BP-02 … BP-17 |
| Plan refs | PLAN §3.2 (public API), §3.3–3.4 (formats), §13.3 (credit text) |

## Goal
Freeze a small, documented public API, and write the README that serves as the **porting reference** for other platforms and languages.

## Scope
1. **`src/index.ts` audit:** export only the PLAN §3.2 API, plus the additions made in the stories:
   - `MoveBatch`, `applyBatch`, `pushBatch`, `resetBatch`
   - `gradeFromSteps`
   - daily helpers
   - `PROFILES`, `SizeProfile`
   - offered-combination helpers from BP-21, if merged

   Nothing from `solver/techniques/*` or `window.ts` is exported.
2. **API snapshot test:** a test that imports `* as api from '../src/index'` and snapshots `Object.keys(api).sort()`, so that accidental exports fail review.
3. **`packages/engine/README.md`** with these sections:
   - What the engine is, and the zero-dependency, pure-function design (including the list of banned globals).
   - Terminology table (piece/line/target/REMOVED/KEPT/UNKNOWN, and how the Balloons theme maps them).
   - Quick start: build a board from the example, evaluate, solve, generate (copy-paste-runnable).
   - API reference, grouped (board, rules, history, solver, grading, generation, rng, serialization, daily, debug), with one line per function, linking to the TSDoc.
   - Puzzle JSON format v1 (schema plus the example from PLAN §3.3).
   - Share code v1 (byte layout plus test vector `AQUFEBEAGACANCFCNDIt`).
   - RNG spec (sfc32 + cyrb128, warm-up, `int`/`weighted`/`shuffle`/`fork` algorithms) in enough detail to port bit-exactly.
   - Technique list and grading rules (PLAN §4, §3.8).
   - Versioning: `ENGINE_VERSION`, `GENERATOR_VERSION`, `FORMAT_VERSION` and when to bump each.
   - Porting checklist: which golden files must pass on the new platform.
   - **Credits:** the exact text from PLAN §13.3.
4. Create the root `README.md` (short project overview, workspace commands, links to PLAN.md and the stories) with the same credit text.

## Existing code (as built in BP-16, BP-17, BP-39)
- The README's conventions for bumping `GENERATOR_VERSION` must link to `packages/engine/test/golden/generate.test.ts` and `CHANGELOG.md` (BP-16 criterion carried over: no README existed then).
- Exports added since the stories were written, all needing README entries and the API snapshot: `line-fit` in `TechniqueId`, `Board.lineWeights`, the daily module (`DAILY_EPOCH`, `DAILY_SCHEDULE`, `DailyParams`, `DailySlot`, `isIsoDate`, `dailySeed`, `weekdayOf`, `daysBetween`, `addDays`, `dailyNumber`, `dailyParams`). Targets count cells.

## Acceptance criteria
- [ ] The API snapshot test exists and passes.
- [ ] Every exported symbol has TSDoc (add a lint rule such as `eslint-plugin-jsdoc` `require-jsdoc` for exported functions in the engine, or a simple custom test).
- [ ] The README quick-start code is executed by a test (extract it into `test/readmeExample.test.ts`).
- [ ] The credit text is present in both READMEs, word for word as in PLAN §13.3.

## As built
- `src/index.ts` was audited, not rewritten: every export is documented and consumed or planned (see the PR notes); `AsciiOptions` was added as the parameter type of `toAscii`. `randomTiling`, `LEVEL_WEIGHTS`, `TIER_RULES`, `GenerateDebug` and friends stay because BP-13, BP-14 and BP-21 use them.
- `test/api.test.ts`: inline snapshot of `Object.keys(api).sort()`, plus a TSDoc check that walks every export of `src/index.ts` with the TypeScript compiler API (no new dependency, no ESLint plugin).
- `test/readmeExample.test.ts` runs the fenced quick-start block of the engine README (between its `quick-start` markers). `test/readme.test.ts` checks the credit text of both READMEs against PLAN §13.3, that every runtime export appears in the README, the example JSON against `test/fixtures/example5.json`, the share-code vector and the RNG reference values.
- The README does not hard-code the current `GENERATOR_VERSION`.
