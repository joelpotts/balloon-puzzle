# BP-21 · CLI `stats` and difficulty calibration

| Field | Value |
|---|---|
| Milestone | M4 |
| Size | **L** |
| Model | **Opus 5.5** (experimental tuning and judgment; changes generator behaviour) |
| Depends on | BP-20 |
| Plan refs | PLAN §5 (`stats` command + sample output), §3.7 (profiles), §3.8 (grading thresholds), §3.10 (perf targets), §7.4 (daily score bands), §9 (calibration and playtesting), §10 (risks) |

## Goal
Build the measuring tool, then use it to tune the size profiles, grading thresholds and daily score bands. Decide which size×tier combinations the app offers. Document everything, and prepare a playtest pack so that humans can check whether the grades *feel* right.

## Part 1: the `stats` command
```
balloons stats --size <n> --difficulty <t> --samples <k> [--seed <s>=bench] [--format text|json]
               [--dump-stuck <dir>] [--profile <file.json>]
```
- Generates k puzzles with seeds `<seed>#1..k`, reading `Generated.debug` (BP-15).
- Reports:
  - tier hit rate
  - attempts p50/p95/max
  - wall time p50/p95/max
  - uniqueness first-try %, repaired %, rejected-unrated %
  - score p10/p50/p90
  - % of puzzles using each technique
- Text format as in PLAN §5:
  ```
  tier hit rate: 100.0% (500/500)
  attempts:  p50 4   p95 19   max 61
  time:      p50 210 ms  p95 1.1 s  max 3.4 s
  uniqueness first-try: 31%   repaired: 22%   rejected unrated: 3%
  score:     p10 24  p50 33  p90 52
  technique use (% of puzzles): saturation 100, subset 71, overlap 100, triple 18
  ```
- `--dump-stuck <dir>`: for unique candidates the logical solver couldn't finish, write the puzzle JSON plus the stuck marks. These are the raw material for discovering new techniques (PLAN §4).
- `--profile` lets you try a profile without code changes.

## Part 2: calibration (run on a dev laptop, record the machine in the doc)
1. For every size 5..12 × every tier, run `stats --samples 300`.
2. Tune `PROFILES` (BP-14) and, only if clearly needed, `TIER_RULES`/`LEVEL_WEIGHTS` (BP-13). Targets:
   - success within `maxAttempts` ≥ 99.9 %
   - PLAN §3.10 timings (10×10 hard p50 < 300 ms, p95 < 1.5 s; 12×12 expert p50 < 2 s, p95 < 8 s)
   - tiers distinct in score distribution: each tier's p50 score clearly above the previous tier's at the same size
3. Produce an **offered-combination table** and add it to the engine:
   ```ts
   // src/generator/availability.ts
   export const OFFERED: Record<number, Tier[]>;   // size -> tiers the UI may offer
   export function isOffered(size: number, tier: Tier): boolean;
   ```
   Combinations that miss their targets are not offered (e.g. 5×5 expert, 12×12 easy).
4. Fill in the BP-17 `DAILY_SCHEDULE.minScore` values ("upper half" = the p50 score for that size×tier) and remove the TODOs.
5. Bump `GENERATOR_VERSION` if anything changed, and update the goldens (BP-16).
6. Write **`docs/calibration.md`**:
   - machine and Node version
   - before/after stats tables for every combination
   - the final profiles and thresholds, with the reasoning
   - the offered table
   - the daily bands
   - stuck-dump observations (any candidate new techniques)

## Part 3: playtest pack (human step; the agent only prepares it)
- `pnpm playtest:pack` writes `docs/playtest/` with 20 puzzles per tier at size 8. Each puzzle comes as a printable ASCII file plus its share code, with the tier hidden; the answer key goes in a separate file.
- `docs/playtest/README.md` gives instructions: solve each puzzle, record the time and a felt difficulty (1–5), and log the results in a shared sheet with columns `code, size, felt (1-5), minutes, gave up?, notes`.
- **The story is complete without the playtest results.** Results feed a follow-up tuning story.

## Existing code (as built in BP-15)
- Read `Generated.debug`: `{ uniqueFirstTry, uniqueAfterRepair, repairs, rejections: Record<RejectionReason, number> }` with reasons `searchLimit`, `noMerge`, `repairsExhausted`, `unrated`, `tierMiss`, `scoreMiss`. `debug` exists only on success; on failure only the message carries the counts. Measure wall time in the CLI.
- BP-15's sweep (30 seeds per size × tier) found these slow combinations, candidates for "not offered": 12×12 easy (p50 7.0 s, p95 33 s), 12×12 medium (p50 1.9 s, p95 9.7 s), 11×11 easy (p50 0.96 s, p95 4.0 s), 11×11 medium (borderline, p95 1.7 s). Confirm with this story's own numbers.
- `--profile` files are validated by `generate` (`BAD_PARAMS` with a `profile.*` path).

## Existing code (as built in BP-20)
- `packages/cli/src/commands/generate.ts` holds the generate loop (`produce`) and the puzzle-file `meta` building; it is not exported yet. Move what `stats` needs into a shared module instead of copying it.
- Flags `--size`, `--difficulty`, `--seed`, `--count`, `--min-score`, `--max-score`, `--max-attempts` already exist in `src/args.ts` (`OptionalFlag`, table-driven allowed-flag check).
- Technique short names for text output live in `src/report.ts` (`techniqueShortName`).

## Acceptance criteria
- [ ] `stats` command implemented with tests (small k, JSON shape, deterministic with a fixed seed except for timing fields).
- [ ] `docs/calibration.md` committed with every section above.
- [ ] `OFFERED` and `isOffered` exported from the engine (update the BP-18 API snapshot).
- [ ] `DAILY_SCHEDULE` has its `minScore`s, and every daily weekday combination is in `OFFERED`.
- [ ] Goldens updated, and the `GENERATOR_VERSION` bump is noted in `CHANGELOG.md`, if anything changed.
- [ ] Playtest pack generated, with an answer key.

## As built
- **`stats`** (`packages/cli/src/commands/stats.ts`, summary maths in `src/statsSummary.ts`): also accepts `--min-score`, `--max-score` and `--max-attempts` (used to check the daily bands); `--samples` is required, `--seed` defaults to `bench`. JSON output (`cliOutputVersion` 1) adds `rejections` (summed by reason), `hasCustomProfile` and `stuckCandidates`. Failed samples count as misses with 2000 attempts; first-try/repaired/unrated percentages are of all attempts of the successful samples. PLAN §5 updated with the extra flags.
- **`--dump-stuck`** needs the unrated candidates, which `Generated.debug` doesn't carry, so `generate` got an optional `onUnrated(puzzle)` hook (no output change). The dump has `<code>.json` (puzzle file, `meta.stuck = { attempt, steps, marks }`, marks `?`/`1`/`0`) and `<code>.txt`; marks are where the default T1–T5 solver stops (PLAN §4).
- **Shared CLI code:** `src/produce.ts` (`produce`), `src/flagValues.ts` (`readTier`, integer flags), `exitCodeForGenerateError` in `exitCodes.ts`, progress helpers in `io.ts`.
- **Calibration:** generator v2. Easy got bigger pieces, hard and expert mostly 1×1/1×2, medium and grading thresholds unchanged. `OFFERED` is `Readonly<Record<number, readonly Tier[]>>` (frozen): 5 → easy, medium; 6–12 → all four. Daily bands: Tue 11, Thu 21, Sat 56, Sun 127. The BP-15 timing notes above are from before the cell-counting rule; the v1 numbers in `docs/calibration.md` replace them.
- **Playtest pack:** `pnpm playtest:pack` (`scripts/playtestPack.ts`) writes `docs/playtest/puzzles/NN.txt`, `codes.txt` and `answer-key.md`; `docs/playtest/README.md` is hand-written.
