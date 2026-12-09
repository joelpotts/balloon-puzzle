# BP-12 · Contradiction (T7) and band-sum (T6)

| Field | Value |
|---|---|
| Milestone | M2 |
| Size | **M** |
| Model | **Opus 5.5** |
| Depends on | BP-11 |
| Plan refs | PLAN §4 (T6 band-sum, T7 contradiction, "ruled out" rules), §3.8 (levels), §11 Q4 & Q16 |

## Goal
Add the two hardest techniques:
- **T7 `contradiction`** (level 5): depth-1 "what if". Allowed only when grading Expert.
- **T6 `band-sum`** (level 4): implemented, but **disabled by default** until playtests decide (Q16).

## Spec

### T7 `contradiction`, level 5
- Enabled only if `SolveOptions.enabled` includes it, or when `grade` is called with `allowContradiction: true` (BP-13).
- For each unknown piece p (ascending id), and for v in `[KEPT, REMOVED]` (in that order):
  1. Copy the marks and set p = v.
  2. Propagate using **only techniques of level ≤ 3** (T1–T4) until a fixpoint, with `stepLimit` 200: use `copyContext`, `applyStep` and `runLoop(copy, selectTechniques({ maxLevel: 3 }), 200)` from BP-10.
  3. If any line becomes inconsistent (`need < 0` or `need > unknown`), return a Step with `decisions: [{ piece: p, value: opposite(v) }]`, `assumption: { piece: p, value: v }`, `lines: [the line that broke]`, and `detail: { chainLength: <number of propagation steps>, brokenLine }`.
- **Never nest assumptions.** Never use uniqueness-based reasoning.
- Hint text needs the chain, so also store `detail.chainPieces` (pieces decided during propagation, in order; cap at 20).
- Performance: cache nothing across calls (keep it simple). The test bench must still meet 10×10 < 100 ms per full solve with T7 enabled. If not, restrict the candidate pieces to those in lines with the smallest `min(need, unknown−need)`, and document it.

### T6 `band-sum`, level 4 (experimental, `enabled` opt-in only)
For each axis (rows first), and each contiguous band of lines `[a..b]` with `2 ≤ b−a+1 ≤ N` (ordered by length, then start):
- Weighted constraint: `Σ_{L in band} target(L) = Σ_p kept_p × w_p`, where `w_p` = the cells of piece p inside the band (its width per row or height per column it crosses; BP-39).
- `R` = `Σ targets − Σ_{kept p} w_p` (the weight still to be kept).
- Deductions, "like a weighted window" (PLAN §4 T6): group the unknown pieces by weight `w`; with `x_w` kept pieces per group, enumerate the count vectors with `Σ_w w × x_w = R`. A group with `x_w = 0` in every feasible vector is popped; a group with `x_w = size` in every one is kept.
  - *Fixed in BP-12 (PLAN wins):* this story first said "if `w_p > R` pop p; if `W − w_p < R` keep p" (`W` = total unknown weight). Because `R = Σ need(L)` and `W = Σ |U(L)|` over the band, that rule never decides anything that T2 (saturation) hasn't already: it never fired in the soundness test. The weighted-window form includes it and adds integer (e.g. parity) reasoning across more than 3 lines.
- Return the first band that yields decisions, with `detail: { from: a, to: b, axis, remaining: R, weights, groupSizes, groupPieces, groupMin, groupMax }`. `from`/`to` are 0-based indexes within the axis, and `axis` is a number (`0` = rows, `1` = columns) because `Step.detail` holds only numbers.
- The whole-board band (length N) is the "Σ row targets = Σ height × kept" identity from PLAN §4.

### Registry
Register T6 at level 4 after `triple-window`, flagged `defaultEnabled: false`. Register T7 at level 5, flagged `defaultEnabled: false` (enabled by the grader for Expert).

## Acceptance criteria
- [ ] Both techniques are covered by the BP-11 soundness property test (add them to the enabled set for that test).
- [ ] T7 fixture: a puzzle that is `stuck` at `maxLevel 4` and solves with T7 enabled; `countSolutions = 1`. Find it with the BP-11 `findFixtures` script.
- [ ] T6 fixture: a puzzle where band-sum yields a deduction that T1–T5 can't make at that state (test it by calling the technique directly on a crafted state, if a full fixture is hard to find; note which in the PR).
- [ ] With default options, neither T6 nor T7 ever appears in a step log (test).
- [ ] T7's `detail.chainLength` and `assumption` are present and correct on the fixture.
