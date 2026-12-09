# BP-11 · Window techniques T3/T4/T5 + soundness tests

| Field | Value |
|---|---|
| Milestone | M2 |
| Size | **L** |
| Model | **Opus 5.5** (core deduction logic; correctness and explainability both matter, and fixtures must be found by search) |
| Depends on | BP-09, BP-10 |
| Plan refs | PLAN §2 (structural facts), §3.6 (generalised window reasoning), §4 (T3, T4, T5 + example solve log), §8 (soundness property test) |

## Goal
Implement the count-based **window** routine once, and expose it as three graded techniques:
- `pair-subset` (level 2)
- `pair-overlap` (level 3)
- `triple-window` (level 4)

Prove soundness with property tests, and create one minimal fixture per technique.

## Background (from PLAN §3.6)
Take a set W of k lines and the current marks. For each line L in W: `need(L) = target − kept`, and `U(L)` = its unknown pieces.
- Partition `⋃ U(L)` into **groups by signature** (the subset of W each piece touches). Group g has size `s_g` and unknown count `x_g ∈ [0, s_g]`.
- Constraints: for every L in W, `Σ_{g ∋ L} x_g = need(L)`.
- Enumerate every feasible vector x (nested loops over at most 2^k − 1 groups).
  - If no vector is feasible: contradiction (shouldn't happen on a valid state; return null and let the loop detect it).
  - If group g has `x_g = 0` in **every** feasible vector: pop all of g.
  - If it has `x_g = s_g` in every one: keep all of g.
- Skip the window if `Π (s_g + 1) > 100_000`, and count skips in a debug counter.

## Spec

### `src/solver/window.ts` (internal)
```ts
function analyseWindow(ctx, lineIds: number[]): { decisions: {piece:number; value:Mark}[]; detail: Record<string, number|number[]> } | null
```
- Decisions come out in ascending piece id.
- `detail` includes `needs` (per line), `groupSizes`, `groupLines` (flattened), and per decided group `min`/`max`, so the UI can explain the step.

### Techniques
- **T3 `pair-subset` (level 2):** ordered pairs (A, B), A ≠ B, sharing ≥ 1 unknown piece, with `U(A) ⊆ U(B)`. Run `analyseWindow([A, B])`; return the first pair (lexicographic by `(min id, max id)`) that yields decisions. Equivalent rule: `U(B)\U(A)` holds exactly `need(B) − need(A)` kept.
- **T4 `pair-overlap` (level 3):** every unordered pair `{A, B}` that shares ≥ 1 unknown piece and is **not** in a subset relation. Order: lexicographic by `(A, B)` with A < B. Closed form for the explanation (PLAN §4): `k_min = max(0, need(A)−|A\S|, need(B)−|B\S|)`, `k_max = min(|S|, need(A), need(B))`. Put both in `detail`.
- **T5 `triple-window` (level 4):** every **connected** triple (the share-graph restricted to the three lines is connected), in lexicographic order of sorted ids. Precompute the share graph once per solver step from the current unknowns.

Register them in the BP-10 registry (`TECHNIQUE_REGISTRY` in `src/solver/techniques/index.ts`) in exactly this order and at these levels. Techniques implement `Technique { id, level, find(ctx: SolverContext) }` from `src/solver/types.ts`; `ctx` gives `board`, `marks`, `target`, `need` and `unknown` per line id.

### Expected behaviour on the plan example (PLAN §4)
From all-UNKNOWN, the full `solveLogically(example5)` log must be exactly (checked with a reference script):
1. `line-saturation` row 4 (line 3) → pop J (piece 9)
2. `line-saturation` col 3 (line 7) → keep B, H, M
3. `line-saturation` col 2 (line 6) → pop G
4. `pair-overlap` lines [1, 2] (rows 2+3) → keep C (piece 2) **and** pop I (piece 8). One window step decides every pinned group.
5. `line-saturation` row 1 (line 0) → pop A, D
6. `line-saturation` row 4 (line 3) → keep K
7. `line-saturation` col 5 (line 9) → pop F
8. `line-saturation` row 2 (line 1) → keep E
9. `line-saturation` col 1 (line 5) → pop L
10. `line-saturation` row 5 (line 4) → keep N

Neither `line-fit` nor `pair-subset` fires before step 4; assert this in the test too. The window enumeration is the spec. *Updated in BP-39 (clues count cells; PLAN §3.3 example replaced).*

### Fixtures (`test/fixtures/techniques/`)
For each of T3, T4 and T5, commit **one minimal puzzle where the technique is required**:
- `solveLogically` with `maxLevel = level − 1` returns `stuck`.
- With `maxLevel = level` it returns `solved`.
- `countSolutions = 1`.

Find them by search: write `scripts/findFixtures.ts` (dev-only, kept in the repo) that generates random small boards with a simple local tiling (don't wait for BP-14), random kept sets, filters for these conditions, and prints the smallest hits as JSON. Each fixture test also asserts the **first** step of the required level (technique, lines, decisions).

## Acceptance criteria
- [ ] example5 log matches exactly (technique, line ids, decisions, order).
- [ ] T3, T4 and T5 fixtures committed and tested as above.
- [ ] **Soundness property test (most important):** on random boards (N ≤ 6, random kept sets, *not* necessarily unique, 500 runs in CI with a fixed fast-check seed, 10,000 nightly), every decision of every step from `solveLogically` (all techniques enabled; BP-12 later added band-sum and contradiction to this test) agrees with **all** solutions from `countSolutions(b, Infinity)`.
- [ ] Completeness sanity: on those boards, if `solveLogically` returns `solved`, the result equals the unique solution.
- [ ] Bench: `solveLogically` on 10×10 graded puzzles stays < 20 ms p95 with triple windows enabled. If not, add the share-graph pruning and document it.
- [ ] `detail` for T4 includes `kMin`, `kMax`, `needs` and `shared` (piece ids).
