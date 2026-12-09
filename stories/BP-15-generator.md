# BP-15 · Puzzle generator (unique, graded, repair)

| Field | Value |
|---|---|
| Milestone | M3 |
| Size | **L** |
| Model | **Opus 5.5** (search and repair heuristics, performance tuning, determinism) |
| Depends on | BP-09, BP-13, BP-14 |
| Plan refs | PLAN §3.7 (generator pseudocode, repair by merge, why grade after uniqueness), §3.10 (perf targets), §8 (property test 2), §10 (risks) |

## Goal
`generate(seed, params)` returns a puzzle that is **deterministic**, has **exactly one solution**, **can be solved without guessing**, and lands on the **requested tier** (and optional score band). It must meet the performance targets.

## Spec (`src/generator/generate.ts`)
```ts
export interface GenerateParams { size: number; tier: Tier; minScore?: number; maxScore?: number;
  profile?: SizeProfile; maxAttempts?: number /* default 2000 */ }
export interface Generated { puzzle: Puzzle; solution: Solution; grade: Grade; attempts: number; seed: string; generatorVersion: number }
export function generate(seed: string, params: GenerateParams,
  hooks?: { shouldAbort?: () => boolean; onProgress?: (attempt: number) => void }): Result<Generated>;
```
Pseudocode (PLAN §3.7):
```
rng = createRng(seed); profile = params.profile ?? PROFILES[tier]
for attempt in 1..maxAttempts:
  if hooks.shouldAbort?.() -> err ABORTED
  hooks.onProgress?.(attempt)
  t = rng.fork("attempt#" + attempt)
  pieces   = randomTiling(N, profile, t.fork("tiling"))
  keepRng  = t.fork("keep")
  keepPct  = keepPercent[0] + keepRng.int(keepPercent[1] - keepPercent[0] + 1)
  solution = pieces.map(() => keepRng.int(100) < keepPct)   // in piece-id order
  board    = buildBoard({ size, pieces, ...computeTargets(...) })
  for repair in 0..profile.maxRepairs:
    cs = countSolutions(board, 2)
    if !cs.exhausted -> next attempt
    if cs.count == 1 -> break
    (board, solution) = repairByMerge(board, solution, cs.solutions, t.fork("repair#"+repair)) or next attempt
  if not unique -> continue
  g = grade(board, { allowContradiction: tier === 'expert' })
  if g.tier === tier && score within [minScore, maxScore] -> return ok(...)
return err GENERATION_FAILED (message includes the attempt count and the reason histogram)
```

### `repairByMerge`
Let `S1` = the intended solution. Pick the found solution that differs from S1 (`S2`), and let `D` = the ascending pieces where they differ.
1. Shuffle D with the repair rng.
2. For each p in D, look at its orthogonal neighbours (ascending id) q whose union with p is a rectangle within `maxSide` and `maxArea`.
3. Take the first such pair, replace p and q with the merged piece, and give it a state from `rng.int(2)`.
4. Re-canonicalise the ids (re-sort by the top-left index, then renumber), remap the solution, and recompute the targets.
5. If no merge is possible, return null.

### Errors
`ABORTED`, `GENERATION_FAILED`, `BAD_PARAMS` (size outside 3..15, unknown tier, `minScore > maxScore`, or a bad seed format).

### Diagnostics
Keep internal counters (attempts, uniqueness first-try rate, repairs, unrated rejections, tier misses). Return them via `Generated.debug?` (optional field; the CLI `stats` command, BP-21, reads it).

## Acceptance criteria
- [ ] **Property tests** (N ∈ 5..10, all tiers; 200 runs in CI, 5,000 nightly):
  - `computeTargets(solution)` equals the targets
  - `countSolutions` = 1 and is exhausted
  - `solveLogically` (with T7 if expert) reaches `solved` and equals the solution
  - `grade.tier` equals the requested tier
  - score is within the band when given
  - `validatePuzzle` passes
- [ ] Determinism: the same seed and params give a deep-equal `Generated` across 2 runs and across 2 fresh processes (spawn in the test).
- [ ] `shouldAbort` returning true stops within one attempt.
- [ ] Perf (opt-in bench, record in the PR): 6×6 easy p50 < 30 ms; 8×8 medium p50 < 100 ms; **10×10 hard p50 < 300 ms and p95 < 1.5 s**; 12×12 expert p50 < 2 s. Combinations that miss their target are listed in the PR as "not offered" candidates for BP-21.
- [ ] Repair is covered by a unit test: a crafted non-unique board (2×2 swap cycle of 1×1s) is fixed by one merge.

## As built (BP-15)
- Files: `src/generator/generate.ts` (`generate`, types), `params.ts` (`BAD_PARAMS` checks), `candidate.ts` (`buildCandidate`: board with targets derived from the solution), `repair.ts` (`repairByMerge(candidate, foundSolutions, profile, rng)`).
- Public exports: `generate` plus the types `GenerateParams`, `Generated`, `GenerateHooks`, `GenerateDebug`.
- `Generated.debug` is always set on success: `{ uniqueFirstTry, uniqueAfterRepair, repairs, rejections: { searchLimit, noMerge, repairsExhausted, unrated, tierMiss, scoreMiss } }`, counted over all attempts of the call. The `GENERATION_FAILED` message lists the same rejection counts.
- `BAD_PARAMS` also covers a non-integer size, non-finite scores, `maxAttempts` < 1 or non-integer, and a `profile` override whose shapes, `keepPercent`, `maxSide`, `maxArea` or `maxRepairs` would make tiling or the keep draw throw.
- The merged piece is kept when `rng.int(2) === 1`. The repair rng shuffles `D` first, then draws that bit.
- `Rng.fork(label)` now checks only the label's alphabet, not the 64-character length of the derived seed, so a 64-character seed can fork into `…/attempt#N/tiling`. Output is unchanged for every seed that worked before.
- `GENERATOR_VERSION` stays 1: this is the first `generate()`. From now on, changes to its output go through the `generator-version-bump` skill (goldens arrive in BP-16).
