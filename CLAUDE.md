# Balloons

A logic puzzle web app. The player pops rectangular balloons on an N×N grid until every row and column clue (the number of squares in that line covered by balloons still standing) is exactly right. It's a variant of Tilepaint, a puzzle published by Nikoli Co., Ltd. (see "Credits and IP" below).

- **`PLAN.md`**: the design. It's the source of truth for architecture, formats, algorithms and decisions.
- **`stories/`**: the work, split into stories. `stories/README.md` has the index, dependency graph, sizes and model guidance.

## Working on a story
- Implement **one story per branch/PR**. Read the story file **and every PLAN.md section in its "Plan refs"** before writing code.
- To run several stories with subagents and merge them, use the **`run-stories`** skill.
- If a story and PLAN.md disagree, **PLAN.md wins**. Fix the story file in the same PR and say so in the description.
- Don't build ahead of the story's scope. Note follow-ups in the PR instead.
- Unresolved product questions (PLAN §11): build with the stated default and leave `// OPEN-QUESTION Qn:` where the code depends on it.
- Before finishing: `pnpm lint && pnpm typecheck && pnpm test`, plus `pnpm --filter @game/web e2e` for web stories. Copy the story's acceptance criteria into the PR description, each with a tick or a note.
- If you're stuck (tests failing over and over, or an unclear design), stop and report what you tried. Don't keep looping.
- Use the **`feature-development`** skill for every story or feature. Its `reference/` files hold the coding conventions.
- For any UI work, also use the **`ui-components`** skill. Build from shared components (`Ui*` basics, `PieceView` plus theme skins) instead of one-off markup. It also covers reading the "Balloons UI redesign" design for M9 stories.

## Layout
pnpm workspace. Nothing depends on the web app or the CLI.
```
packages/engine   @game/engine  pure TS game logic: rules, solver, generator, grader, formats, RNG, daily schedule
packages/cli      @game/cli     Node CLI `balloons`, a consumer of the engine
apps/web          @game/web     Vue 3 + Vite + Pinia app, a consumer of the engine
```
Consumers import **only** from `@game/engine` (the package root), never from `@game/engine/src/...`.

## Commands
| Task | Command |
|---|---|
| install | `pnpm i` |
| all checks | `pnpm lint && pnpm typecheck && pnpm test` (`lint` = ESLint + `prettier --check` + the engine no-deps check; `typecheck` = `tsc -b` for engine/CLI + `vue-tsc -b` for the web app) |
| auto-fix style | `pnpm format && pnpm lint:fix` (review what changed) |
| build | `pnpm build` |
| web dev server | `pnpm --filter @game/web dev` (to look at the app in a browser, use the `run-app` skill) |
| web E2E | `pnpm --filter @game/web e2e` (builds, then runs Playwright against `vite preview`) |
| opt-in benches / big property runs | `BENCH=1 pnpm test -- <file>` / `NIGHTLY=1 pnpm test` |
| find minimal technique fixtures | `node --import ./scripts/tsResolveHook.mjs scripts/findFixtures.ts [attemptsPerSize] [seed]` |
| CLI (after build) | `pnpm exec balloons --help` (commands: `generate`, `solve`, `grade`, `validate`, `encode`, `decode`, `stats`, `daily`, `play`) |
| regenerate engine goldens | `pnpm --filter @game/engine golden:update` (**only** via the `generator-version-bump` skill; tests in `packages/engine/test/golden/generate.test.ts`) |
| cross-browser goldens | `pnpm --filter @game/engine test:browser` (Chromium, WebKit, Firefox; needs `pnpm exec playwright install`) |
| regenerate the playtest pack | `pnpm playtest:pack` (writes `docs/playtest/`) |

## Code style (enforced by `eslint.config.js` + Prettier; details in the feature-development skill)
- Always use braces: `{` on the condition's line, `}` on its own line.
- camelCase identifiers and `.ts` file names; PascalCase types and `.vue` files; UPPER_CASE for config constants.
- No `any`: use `unknown` and narrow it. No enums: use `as const` objects.
- Vue: one attribute per line once there's more than one; camelCase props and events in templates; `<script setup lang="ts">` first.
- Readable first. Optimise only hot paths that miss a stated target, and comment the trade-off.

## Engine rules (lint and tsconfig enforce most of these; never work around them)
- **No runtime dependencies** in `packages/engine/package.json`.
- **No platform APIs:** no DOM, `node:*`, `window`, `process`, `Date`, `Intl`, `crypto`, `setTimeout`, `TextEncoder`. **Never `Math.random`.** Use `createRng(seed)`.
- Pure functions, plain JSON-serializable data, no classes in the public API, **no TS `enum`** (use `as const` objects).
- **Theme-neutral wording:** piece, line, target, `REMOVED`, `KEPT`, `UNKNOWN`. "Balloon" and "pop" never appear in the engine.
- Data is **0-based**. Anything shown to people (CLI text, UI, screen-reader labels) is **1-based**.
- Untrusted or user input returns `Result<T>` (`{ ok, value } | { ok: false, error: { code, message, path? } }`). Throw only on programmer error.
- Keep the public API small. Anything new exported from `src/index.ts` must update the API snapshot test and `packages/engine/README.md`.

## Determinism and versioning (critical)
The same seed + params + `GENERATOR_VERSION` must give the same puzzle on every platform.
- Integer-only RNG maths. Sort numbers with an explicit `(a, b) => a - b`. Never let output depend on iteration order you don't control.
- **Any change that can alter `generate(seed, params)` output** must go through the **`generator-version-bump`** skill. That covers the RNG, tiling, size profiles, keep ratio, repair, technique set or order, grading weights or thresholds, `OFFERED`, and the daily schedule or score bands. Golden tests fail until it's done.
- `FORMAT_VERSION` (puzzle JSON or share code) changes only for breaking format changes, and decoders must keep reading every published version.

## Daily puzzles
- The app **generates each daily on the device**, in the Web Worker, with `generate(dailySeed(date), dailyParams(date))`. Players get the same puzzle only because generation is deterministic, so the rules above are what keeps everyone on the same daily. No daily files are committed or served (PLAN §7, changed 2026-12-10 in BP-40).
- **A `GENERATOR_VERSION` bump changes every daily, past and future**, once players update. Say so in the PR and the CHANGELOG, and after launch only do it on purpose (PLAN §7.5).
- "Today" in the app is the player's **local** date. Build it from `getFullYear/getMonth/getDate`, never `toISOString()`.
- `DAILY_EPOCH` (daily #1) is a default until launch (Q9). Changing it only renumbers the days.

## Web app rules
- **Theme seam:** all theme wording, visuals, sounds and share glyphs live in `apps/web/src/themes/<id>/`. Core components get words from `useTheme().strings`. Lint fails on "balloon"/"pop" outside `src/themes/`.
- Heavy engine calls (`generate`, `countSolutions`, `grade`) run **only in the Web Worker** (`src/engine/engine.worker.ts`).
- All game state changes go through engine functions (`applyBatch`, `pushBatch`, `undo`, `redo`). Stores hold state, not game logic.
- Accessibility is required, not polish:
  - everything playable by keyboard
  - states distinguishable without colour
  - screen-reader labels on pieces and clues
  - respect `prefers-reduced-motion`
  - target WCAG 2.2 AA
- **No third-party runtime requests:** no CDNs, web fonts, analytics or embeds. The CSP in `index.html` must stay strict. Never use `v-html` with user-provided strings.
- localStorage keys are `bp:v1:*`, accessed only through `src/persistence/storage.ts`, which must never throw on corrupt data.

## Testing
- Vitest everywhere; fast-check for property tests (fixed seeds); Playwright for E2E.
- Shared fixture: the PLAN §3.3 5×5 example, share code `AQUFEBEAGACANCFCNDIt`, solution keep = `01101001001011`. Clues count cells. It grades **medium** (score 15, one `pair-overlap` step).
- The **solver soundness property test** (every deduction agrees with *all* solutions on random small boards) must pass for every technique change.
- Don't weaken or delete a failing golden or property test to get green. Find out why it fails.

## Credits and IP
- Credit text (Help → Credits, root README and engine README) is fixed in PLAN §13.3. Keep it word for word.
- Never use "Tilepaint" or "Nikoli" as product naming or branding. Never copy Nikoli's rules text, puzzles or images. Tutorial and puzzles are original.
- Sound and image assets need a clear license, recorded next to the asset (`LICENSES.md`).

## Git
- Branch per story (`bp-NN-short-name`), small commits, peer review before merge.
- Never commit secrets or `.env` files.
