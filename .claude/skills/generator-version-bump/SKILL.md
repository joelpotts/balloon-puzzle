---
name: generator-version-bump
description: Use when a change can alter the engine's generate(seed, params) output, or when engine golden tests fail with "Generator output changed". Covers changes to the RNG, tiling, size profiles, keep ratio, repair, solver technique set or order, grading weights or thresholds, OFFERED combinations, or the daily schedule and score bands. Walks through deciding whether a bump is really needed, bumping GENERATOR_VERSION, regenerating goldens, saying that every daily changes, the CHANGELOG entry and the PR notes.
---

# Generator version bump

`GENERATOR_VERSION` (in `packages/engine/src/version.ts`) promises players and other platforms that **the same seed + params + generator version always produce the same puzzle**. Shared seeds, golden tests, future ports and the daily puzzles all rely on it. The app generates each daily from its date (PLAN §7), so any output change re-rolls **every daily, past and future**, for each player as soon as they update. This skill makes sure an output change is **intended**, **versioned** and **recorded**, and that the daily impact is said out loud.

Background: PLAN.md §3.5 (determinism rules), §7.5 (versioning) and §8 (golden tests); stories BP-16 (goldens) and BP-40 (dailies generated on the device).

**Comparing with main.** The repo may have no remote, so every git check below compares against the point where this branch left `main`. Set it once per shell:
```sh
BASE=$(git merge-base HEAD main)
```

## 0. Before generation exists: no bump

Until `generate()` (BP-15) and the generator golden tests (BP-16) are on `main`, no output has been published, so there's nothing to version. Changing the RNG, tiling, profiles or techniques before then needs **no bump**. Write "no bump: generate()/goldens don't exist yet" in your report and stop. The RNG goldens in `test/golden/rng.test.ts` still apply: if you changed the RNG on purpose, ask the user first.

Check:
```sh
ls packages/engine/src/generator/generate.ts packages/engine/test/golden/ 2>/dev/null
```
If there's no `generate.ts` and no generator golden file, this step applies.

## 1. Decide whether a bump is needed

Run the engine goldens:
```sh
pnpm --filter @game/engine test -- golden
```

| Golden result | Meaning | Action |
|---|---|---|
| Pass | Output is unchanged (for example a pure refactor or a speed-up) | **No bump.** Stop here. Mention "goldens unchanged" in the PR. |
| Fail, and you **meant** to change generation | Expected | Continue with step 2. |
| Fail, and you did **not** mean to change generation | **A bug.** You've broken determinism | **Don't bump.** Find the cause. Usual suspects: iteration order, a missing sort comparator, a changed technique scan order, the RNG being consumed in a different order (use `rng.fork(label)` for new random draws), or floating-point maths. Fix it until the goldens pass. |

Changes that **always** need a bump, even if the current golden set happens to pass (the goldens are a sample, not proof):
- RNG algorithm, seeding, `int`/`weighted`/`shuffle`/`fork`
- tiling algorithm, `PROFILES`, keep ratio, `maxRepairs`, repair-by-merge
- adding, removing or reordering techniques, or changing a technique's level or scan order
- `LEVEL_WEIGHTS`, `TIER_RULES`
- `OFFERED`, `DAILY_SCHEDULE`, daily `minScore` bands, `dailySeed`

If you're unsure, ask the user rather than guessing.

## 2. Check whether this branch already has a bump

There should be at most one bump per PR:
```sh
git diff "$BASE" -- packages/engine/src/version.ts
```
If `GENERATOR_VERSION` has already gone up on this branch, **don't bump again**. Go to step 4 (regenerate) and extend the existing CHANGELOG entry.

## 3. Bump

In `packages/engine/src/version.ts`, raise `GENERATOR_VERSION` by exactly **1** (an integer). Don't touch:
- `FORMAT_VERSION`: changes only for breaking JSON or share-code format changes, which is a separate decision for the user.
- `ENGINE_VERSION`: package semver, handled by the release process.

## 4. Regenerate the goldens (never edit them by hand)

```sh
pnpm --filter @game/engine golden:update
git diff --stat packages/engine/test/golden/
```
If `golden:update` doesn't exist yet (before BP-16), stop and tell the user. Don't hand-edit golden files.

Review the diff:
- Every entry's `generatorVersion` is the new number.
- Changes match the intent. A profile tweak for `hard` should mostly change `hard` entries; if `easy` entries changed too, find out why before continuing.
- No entry shows a tier different from what its params asked for.
- RNG goldens (`rng.test.ts`) should change **only** if the RNG itself changed. If the RNG changed, check the new values against the independent reference implementation in that test.

## 5. Say what happens to the dailies

There are no daily files: the app generates `generate(dailySeed(date), dailyParams(date))` on each device (PLAN §7). So a bump (and a change to `DAILY_SCHEDULE` or the score bands) changes **every daily, past and future**, once a player updates, and two players can briefly see different puzzles on one date during a rollout.
- `golden:update` also rewrites `test/golden/daily.json` (the 14 pinned dailies); `golden:update daily` rewrites only that file. Review its diff like the other goldens.
- After launch, do this only when it is worth it, release it on purpose (release note, ideally on a Monday), and say so in the PR and the CHANGELOG.
- Results already recorded keep their time and number, and an in-progress daily keeps its saved puzzle (its save stores the share code, PLAN §6.7), so nobody's game is swapped.
- The NIGHTLY test (`NIGHTLY=1 pnpm test`) generates the first 400 dailies and checks each is unique and in its weekday band. Run it, because it is the quality control for the new generator.

## 6. Check calibration still holds (only for profiles, grading, OFFERED or schedule changes)

```sh
pnpm build
for t in easy medium hard expert; do pnpm exec balloons stats --size 10 --difficulty $t --samples 100 --seed bump-check; done
pnpm exec balloons stats --size 12 --difficulty expert --samples 50 --seed bump-check
```
- Confirm tier hit rate ≥ 99.9 % and the PLAN §3.10 timing targets, for the combinations you touched plus every combination used by `DAILY_SCHEDULE`.
- Every daily weekday combination must still be in `OFFERED`.
- If a combination now misses its targets, remove it from `OFFERED`, or revert the tuning, and say so in the PR.
- Update `docs/calibration.md` with the new numbers if they changed.

## 7. CHANGELOG

Add an entry under **"Generator versions"** in the root `CHANGELOG.md`, newest first:
```md
### Generator v<N> (<YYYY-MM-DD>)
- **What changed:** <one or two lines, e.g. "hard profile: 1×1 weight 2 → 1, 2×3 weight 3 → 4">
- **Why:** <e.g. "hard 10×10 p95 generation time 2.3 s → 1.1 s; playtest said hard felt too easy">
- **Affects:** <sizes/tiers/dailies affected>
- **Dailies:** every daily, past and future, changes for players on v<N> (PLAN §7.5).
```

## 8. Run every check

```sh
pnpm lint && pnpm typecheck && pnpm test
pnpm --filter @game/engine test:browser   # cross-runtime goldens (Chromium, WebKit, Firefox), from BP-16
```
All must pass. Never weaken, skip or delete a golden or property test to get green.

## 9. PR description

Add this section:
```md
## Generator version bump: v<N-1> → v<N>
- Reason: <why output changes>
- Goldens regenerated with `golden:update`; diff reviewed: <summary, e.g. "18/40 entries changed, all hard/expert">
- Dailies: every daily changes once players update (PLAN §7.5); `daily.json` goldens regenerated and reviewed; NIGHTLY 400-day test passed
- Calibration: <"not affected" | stats summary + docs/calibration.md updated>
- CHANGELOG: updated
```

## Never
- Hand-edit golden files.
- Bump twice in one PR, or bump by more than 1.
- Bump to silence an **unintended** golden failure. That's a determinism bug.
- Change `FORMAT_VERSION` or `ENGINE_VERSION` as part of this skill.
