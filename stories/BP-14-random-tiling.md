# BP-14 · Random tiling and size profiles

| Field | Value |
|---|---|
| Milestone | M3 |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-02, BP-03 |
| Plan refs | PLAN §3.7 (random tiling, size-mix profiles table, rationale), §11 Q5 (piece size limits) |

## Goal
Deterministically produce a random rectangle tiling of an N×N grid with a controllable mix of piece sizes. Piece size is the main lever on uniqueness and difficulty.

## Spec

### `src/generator/profiles.ts`
```ts
export interface ShapeWeight { w: number; h: number; weight: number }   // integer weight
export interface SizeProfile {
  shapes: ShapeWeight[];          // both orientations listed explicitly (1x3 and 3x1 separately)
  keepPercent: [min: number, max: number];   // integer percent, inclusive
  maxSide: number;                // ≤ 4 (share-code limit)
  maxArea: number;                // default 8 (OPEN-QUESTION Q5)
  maxRepairs: number;             // default 6 (used by BP-15)
}
export const PROFILES: Record<Tier, SizeProfile>;
```
Initial weights from PLAN §3.7 (columns 1×1, 1×2, 1×3, 1×4, 2×2, 2×3, 3×3, 2×4). Each non-square shape gets the listed weight **for each orientation**.

| Profile | 1×1 | 1×2 | 1×3 | 1×4 | 2×2 | 2×3 | 3×3 | 2×4 | keepPercent |
|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 6 | 3 | 1 | 2 | 1 | 0 | 0 | 50–65 |
| medium | 3 | 6 | 4 | 2 | 3 | 2 | 0 | 0 | 45–60 |
| hard | 2 | 5 | 4 | 2 | 4 | 3 | 1 | 1 | 45–55 |
| expert | 2 | 4 | 4 | 3 | 4 | 4 | 1 | 2 | 45–55 |

Shapes with weight 0 are omitted. These values are **starting points**; BP-21 calibrates them.

### `src/generator/tiling.ts`
```ts
export function randomTiling(size: number, profile: SizeProfile, rng: Rng): Piece[];
```
Algorithm (PLAN §3.7):
1. Scan the cells row-major.
2. At each uncovered cell (always a top-left corner), take the profile shapes (in the declared order) that fit: in bounds, every cell free, `w,h ≤ maxSide`, `w*h ≤ maxArea`.
3. Pick one with `rng.weighted`. If none fits, place 1×1 (it always fits).
4. Assign ids in placement order. This is already canonical order.

## Acceptance criteria
- [ ] Property test (sizes 3..15, all profiles, random seeds): exact cover, canonical order, `validatePuzzle` passes (with dummy targets), and every piece respects `maxSide` and `maxArea`.
- [ ] Determinism: the same seed and profile give an identical tiling (2 runs deep-equal). Add a golden test of one 8×8 tiling per profile, rendered with `toAscii` if BP-08 is merged, else as JSON.
- [ ] A distribution test (loose): over 200 tilings of 10×10 with the `easy` profile, the fraction of 1×1 cells is reported in the PR (no hard assertion; it informs BP-21).
- [ ] 12×12 tiling takes < 1 ms.
