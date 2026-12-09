# BP-39 · Clues count cells (rule change)

| Field | Value |
|---|---|
| Milestone | M3 |
| Size | **L** |
| Model | **Opus 5.5** (weighted constraint reasoning across solver, grader and generator; soundness) |
| Depends on | BP-15, BP-26, BP-32 (all merged) |
| Blocks | BP-16, BP-17, BP-20, BP-27, BP-29, BP-34 and everything after them |
| Plan refs | PLAN §0, §2 (weights, key facts 1–5), §3.1 (`lineWeights`), §3.2 (`computeTargets`, `LineEval`, `TechniqueId`, `validatePuzzle`), §3.3 (new example), §3.4 (test vector), §3.6 (weighted constraint model, windows, complete solver), §3.7 (calibration note), §4 (techniques incl. `line-fit`, example log), §5 (CLI samples), §6.5 (clue wording), §8, §11 Q1/Q21, §13 |

## Goal
A clue counts the **cells** of its line covered by standing pieces, not the number of pieces. A piece adds its **width** to every row it crosses and its **height** to every column it crosses. Change the engine, CLI tests and web app to that rule, and replace the shared example with the new PLAN §3.3 puzzle.

Nothing has been published yet: `FORMAT_VERSION` and `GENERATOR_VERSION` stay at **1**, there are no generator goldens yet (BP-16) and no daily files. Do **not** use the `generator-version-bump` skill.

## Scope (work in this order, keeping tests green at each checkpoint)

### 1. Board and rules
- `Board.lineWeights: number[][]` (same order as `linePieces`), built in `board.ts`.
- `computeTargets`, `evaluate`/`LineEval` (`standing`, `kept`, `unknown` in cells), `isSolved`, mistakes: all weighted.
- `validatePuzzle`: Σ rowTargets ≠ Σ colTargets → `BAD_TARGETS` (find the existing code for out-of-range targets and reuse it).
- Hand-made tests from PLAN §8: a kept 3×1 adds 3 to its row and 1 to each column; a 2×2 adds 2 to each of its rows and columns.

### 2. Complete solver (`solver/complete.ts`)
- Per-line `need`/`cap` counters in cells; propagation: need 0 → pop all, need = cap → keep all, weight > need → pop. Branch on `min(need, cap − need)`. Keep the node-limit behaviour.
- Cross-check against brute force on random small boards (existing property tests: update their oracle to weighted targets).

### 3. Logical solver and techniques
- `window.ts`: groups by **weight vector** over the window's lines; constraints `Σ x_g · w_g(L) = need(L)`.
- T1 `line-empty-full`: target 0 → pop all; target N → keep all.
- T2 `line-saturation`: adds "pop any piece with weight > need".
- **New `line-fit`** (level 2, registry order after saturation, before `pair-subset`): single-line subset sum (PLAN §4 T2b). Add to `TechniqueId` and the registry with `detail` for hints. *(Fixed while building: the grader weighs steps by `LEVEL_WEIGHTS[level]`, so there is no per-technique grading table to update; the API snapshot test and the engine README don't exist yet (BP-18).)*
- T3 `pair-subset`, T4 `pair-overlap`, T5 `triple-window`, T6 `band-sum`: weighted per PLAN §4. T7 `contradiction` unchanged apart from using the weighted propagation.
- Technique fixtures (`test/fixtures/techniques/*.json`): regenerate minimal fixtures with `scripts/findFixtures.ts` (update it for the new rule and add `line-fit`). Each fixture must still need its technique (not solvable by lower levels).
- The **soundness property test** must pass unchanged in spirit (every deduction agrees with all solutions), now on weighted targets.

### 4. Grader and generator
- Grader logic is unchanged; check `example5` grades **medium, score 15, maxLevel 3**, techniques `{ "line-saturation": 9, "pair-overlap": 1 }`, with the exact 10-step log in PLAN §4.
- Generator: no algorithm change is required beyond using the weighted solvers. Re-run its tests; if a tier becomes too rare for a test's size/time budget (likely hard/expert at small sizes, see PLAN §3.7 note and §10), adjust the **test** combinations and record the measured hit rates in "As built". Do not tune profiles or thresholds here: that is BP-21.

### 5. Fixtures and the shared example
- Replace `packages/engine/test/fixtures/example5.{ts,json}` and `packages/cli/test/fixtures/example5.json` with PLAN §3.3 (14 pieces, code `AQUFEBEAGACANCFCNDIt`, solution `01101001001011`).
- Share code test vector from PLAN §3.4 (bytes `01 05 05 10 11 00 18 00 80 34 21 42 34 32 2d`). Broken-checksum code: `AQUFEBEAGACANCFCNDIu` → `BAD_CHECKSUM`.
- Update every test that used the old example's piece ids or counts (rules, board, ascii, grader, solver, serialize, CLI `validate`/`puzzleFiles` helpers). ASCII expected output: PLAN §3.3.
- Add a brute-force test that the example has exactly one solution.

### 6. Web app
- Clue badges and screen-reader text count **squares** (PLAN §6.5): "Row 3: needs 4 squares, 6 standing, 2 too many", etc. Theme strings stay in `src/themes/<id>/`; core components get words from `useTheme().strings`. Update `boardLabels.ts`, announcements and their tests.
- Update web unit tests and E2E (`smoke`, `board`, `keyboard`, `theme`, `play`, `testHelpers.ts`, `navigation.test.ts`, `gameStore.test.ts`) to the new example. Use piece letters A–N from PLAN §3.3 (ids 0–13); winning = keep B C E H K M N.
- Check the page with the `run-app` skill at `/p/AQUFEBEAGACANCFCNDIt`: clue numbers match PLAN §3.3, popping a piece changes each clue by the piece's cells, the puzzle can be won.

### 7. Docs
- Engine README: rules paragraph, `line-fit`, `lineWeights`. Root README rules text if it describes clues. Credits text is PLAN §13.3 word for word (it changed).
- Later stories: grep `stories/` for the old example (`AQVBUgQ`, `1101001100`, "rows 4+5", piece ids 2/4/5/8/9) and for "balloons touching"/"pieces touching" wording, and align them.

## Acceptance criteria
- [ ] `computeTargets` of the §3.3 example with solution `01101001001011` gives rows `[3,4,2,1,4]`, cols `[2,3,4,3,2]`; `encodeShareCode` gives `AQUFEBEAGACANCFCNDIt`.
- [ ] `countSolutions` of the example is exactly 1 (and brute force agrees).
- [ ] `solveLogical` on the example produces exactly the 10-step log in PLAN §4; `grade` → medium, 15, maxLevel 3.
- [ ] `line-fit` exists in `TechniqueId`, the registry (level 2, before `pair-subset`), grading (by level), hint `detail`, with a minimal fixture that saturation alone can't solve. (API snapshot and README: BP-18.)
- [ ] Soundness property test and complete-vs-brute-force property test pass on weighted targets (default and `NIGHTLY=1` runs).
- [ ] `validatePuzzle` rejects Σ rows ≠ Σ cols with `BAD_TARGETS`.
- [ ] Generator tests pass; measured hit rates per tested tier/size recorded below.
- [ ] Web clue labels and announcements say squares; E2E win flow uses the new example.
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` and `pnpm --filter @game/web e2e` pass.
- [ ] No remaining references to `AQVBUgQCkCIyEhERng` / `1101001100` outside git history.

## Out of scope
Profile or threshold recalibration (BP-21), goldens (BP-16), segment clues or non-rectangular pieces (PLAN §11 Q21).

## As built
- **Generator test combinations** (`generate.property.test.ts`, `SIZES_BY_TIER`): easy 5–10, medium 5–10, hard 9–12, expert 11–12. Profiles and thresholds unchanged (BP-21).
- **Measured hit rates** (100 seeds each, default 2000 attempts, `GENERATOR_VERSION` 1):

  | Tier | 5×5 | 6×6 | 7×7 | 8×8 | 9×9 | 10×10 | 11×11 | 12×12 |
  |---|---|---|---|---|---|---|---|---|
  | easy | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
  | medium | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
  | hard | 3% | 36% | 41% | 99% | 100% | 100% | 100% | 100% |
  | expert | 1% | 1% | 2% | 22% | 44% | 88% | 100% | 100% |

  Easy 12×12 is slow (p50 1.6 s, max 9.7 s): calibrate in BP-21.
- **Complete solver bench:** `countSolutions` 12×12 unique, median 0.061 ms, p95 0.203 ms.
- **Soundness test:** besides the random full-run check, each single technique is now also tested after level 1 only, because `pair-overlap` never fired in 500 random full runs once `line-fit` and `pair-subset` sit before it. The checked list is `line-saturation`, `line-fit`, `contradiction` plus the single-technique runs.
- **Technique fixtures:** `findFixtures.ts` now requires a fixture to be stuck with every technique before its own; `pair-subset.json`, `pair-overlap.json`, `triple-window.json` and `contradiction.json` were regenerated and `line-fit.json` added. `bandSumState.json` keeps its tiling with new weighted targets (2 solutions; band-sum removes piece 16).
- **Validation:** Σ row targets ≠ Σ column targets → `BAD_TARGETS`.
- **Web:** clue and status labels say squares (PLAN §6.5); E2E `BIG_12` regenerated (seed `e2e-big-12`, medium) and screenshot baselines updated.
- **Stories aligned:** BP-02, 04, 07, 08, 09, 10, 11, 12, 13, 18, 19, 20, 24, 25, 29, 34 and `stories/README.md` now use the new example and the cell-counting wording.
