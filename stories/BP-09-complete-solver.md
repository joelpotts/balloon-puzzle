# BP-09 · Complete solver (`countSolutions`)

| Field | Value |
|---|---|
| Milestone | M2 |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-04 |
| Plan refs | PLAN §3.6 (constraint model, complete solver), §3.10 (perf targets), §8 (property test 4) |

## Goal
A fast exact solver that counts solutions up to a limit. The generator uses it to guarantee uniqueness, and the app uses it to check imported puzzles.

## Spec (`src/solver/complete.ts`)
```ts
export function countSolutions(b: Board, limit?: number /* default 2 */, opts?: { nodeLimit?: number /* default 2_000_000 */; startMarks?: Marks }):
  { count: number; solutions: Solution[]; exhausted: boolean };
```
- **Model:** each piece is a 0/1 variable. For every line L: `Σ kept(p in L) = target(L)`. Per line, track `need = target − kept` and `unknown = |U(L)|`. A line is consistent iff `0 ≤ need ≤ unknown`.
- **Propagation** (to a fixpoint): if `need = 0`, set all unknowns in L to REMOVED; if `need = unknown`, set them all to KEPT. Use incremental per-line counters and a **trail stack** for undo; don't copy arrays per node.
- **Branching:** among lines with `unknown > 0`, choose the line minimising `min(need, unknown − need)`; ties go to the lowest line id. Branch on its lowest-id unknown piece, trying `REMOVED` first, then `KEPT`.
- Stop when `count === limit`. Return the found solutions in discovery order.
- `exhausted = true` means the search was complete (count is exact up to the limit). `false` means `nodeLimit` was hit, and the caller must treat the result as unknown.
- `startMarks`: KEPT and REMOVED marks are treated as fixed (used by tests and hints).
- **Deterministic:** the same input always gives the same solutions in the same order.

## Acceptance criteria
- [ ] example5 gives `count 1`, solution `01101001001011`, `exhausted true`.
- [ ] A hand-made non-unique 2×2 of four 1×1s with all targets 1 gives `count 2`.
- [ ] An impossible puzzle (targets inconsistent) gives `count 0`.
- [ ] **Property test vs brute force:** for random boards with ≤ 16 pieces and random targets (from a random kept set, so at least one solution exists), `countSolutions(b, Infinity).count` equals the 2^P enumeration count, and every returned solution satisfies `computeTargets`.
- [ ] Node limit: a test with `nodeLimit: 10` on a large board returns `exhausted: false` and doesn't hang.
- [ ] Bench (opt-in test): 12×12 unique puzzles, p95 < 50 ms on a dev laptop. Record the numbers in the PR.
