# Changelog

## Dailies are generated on the device (BP-40, 2026-12-10)

No `GENERATOR_VERSION` bump: `generate()` output is unchanged. `DAILY_EPOCH` is now `2026-12-07` (a Monday), which only renumbers the days. The static daily pipeline (`pnpm daily:build`, `pnpm daily:check`, the `daily-files` CI job, `apps/web/public/daily/`) is gone.

## Generator versions

The app generates each daily from its date (PLAN §7), so a generator version change re-rolls every daily, past and future, once players update: say so in each entry below.

`GENERATOR_VERSION` (`packages/engine/src/version.ts`) changes whenever `generate(seed, params)` can give a different puzzle. The goldens in `packages/engine/test/golden/generate.test.ts` fail until a change is versioned: see the `generator-version-bump` skill. Newest first.

### Generator v2 (2026-12-09)

- **What changed:** BP-21 calibration. Size profiles: easy now uses bigger pieces (1×1 4 → 2, 1×2 6 → 5, 1×3 3 → 4, 1×4 1 → 2, 2×2 2 → 3, 2×3 1 → 2, adds 3×3 and 2×4 at 1), hard and expert now use mostly small pieces (hard 1×1 6, 1×2 6; expert 1×1 8, 1×2 5; no pieces over 4 cells in expert). Medium, `TIER_RULES` and `LEVEL_WEIGHTS` are unchanged. `DAILY_SCHEDULE` gets its "upper half" score bands: Tue `minScore` 11, Thu 21, Sat 56, Sun 127. New `OFFERED`/`isOffered` table (5×5 hard and expert not offered).
- **Why:** with clues counting cells, small equal-sized pieces are what make deductions hard, so the v1 profiles had it the wrong way round: hard and expert missed their tier on small boards (expert 10×10 hit 86 %, 5–8 under 21 %), and 12×12 easy took p50 1.9 s, p95 11 s. Now every offered combination hits 300/300 with a median of at most 95 attempts, and 12×12 easy takes p95 0.13 s (`docs/calibration.md`).
- **Affects:** easy, hard and expert at every size, and so every daily but Wednesday (7×7 medium, no score band); medium puzzles are unchanged.
- **Dailies:** none were published at the time (superseded by BP-40: dailies are generated on the device, so this change applies to every daily).

### Generator v1 (2026-12-09)

- **What changed:** initial generator. Clues count cells (BP-39), so a kept piece adds its cell count to each row and column it touches.
- **Why:** first published version; the goldens freeze it.
- **Affects:** everything.
- **Dailies:** none were published at the time (superseded by BP-40: dailies are generated on the device).
