# BP-03 · Seeded deterministic RNG

| Field | Value |
|---|---|
| Milestone | M1 |
| Size | **S** |
| Model | **Sonnet 5.5** (small, but bit-exact correctness is critical for daily puzzles and ports) |
| Depends on | BP-01 |
| Plan refs | PLAN §3.5 (RNG), §3.2 (`Rng` interface) |

## Goal
A string-seeded, cross-platform deterministic PRNG. The same seed must give the same sequence in every JS engine and in a future port to another language.

## Spec
- **Algorithm:** `sfc32` (Small Fast Counter, 32-bit), seeded from **`cyrb128`** applied to the seed string. Use only 32-bit integer ops (`Math.imul`, `>>>`, `| 0`, `^`). No floats anywhere.
- Hash the seed string using `charCodeAt` directly. Seeds are validated against `/^[A-Za-z0-9:_./#-]{0,64}$/`; anything else throws `RangeError` (programmer error). Callers validate user input first. The `#` is needed for CLI `--count` seeds (`seed#1`) and generator forks (`attempt#3`).
- After seeding, discard the first 12 outputs (standard sfc32 warm-up), and document this.
- Interface (`src/rng.ts`):
  ```ts
  export interface Rng {
    nextU32(): number;                                       // 0 .. 2^32-1
    int(maxExclusive: number): number;                       // unbiased, rejection sampling
    pick<T>(xs: readonly T[]): T;                            // throws on empty
    weighted<T>(xs: readonly { item: T; weight: number }[]): T; // integer weights ≥ 0, total > 0
    shuffle<T>(xs: T[]): T[];                                // in place Fisher–Yates, returns xs
    fork(label: string): Rng;                                // createRng(seed + "/" + label)
  }
  export function createRng(seed: string): Rng;
  ```
- `int(n)`: requires `1 ≤ n ≤ 2^32`. Rejection sampling: `limit = 2^32 - (2^32 % n)`; redraw while `x >= limit`; return `x % n`.
- `weighted`: integer weights only (throws on a non-integer). Draw `int(total)` and walk the cumulative sum.
- `fork` must not consume from the parent stream.

## Acceptance criteria
- [ ] Golden test: the first 16 `nextU32()` outputs for seeds `""`, `"a"` and `"daily:2026-01-01"` are hard-coded in `test/golden/rng.test.ts`. Generate them once from the implementation, then **cross-check by hand-running the reference sfc32/cyrb128 algorithm** in the test with an independent, straightforward implementation (or a published reference vector if available).
- [ ] `int(n)` stays in range for n ∈ {1, 2, 3, 7, 2^31, 2^32} (property test).
- [ ] Chi-square sanity check (loose bound) for `int(6)` over 60,000 draws.
- [ ] `fork("x")` is deterministic and doesn't change the parent's next output.
- [ ] `weighted` respects zero weights (never picked).
- [ ] The module contains no `Math.random`, `Date` or floating-point division (grep in the test or review).

## Notes
This module is the basis of daily-puzzle reproducibility. Any change to its output requires a `GENERATOR_VERSION` bump (see the README conventions).
