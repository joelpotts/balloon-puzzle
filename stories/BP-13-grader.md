# BP-13 · Difficulty grader

| Field | Value |
|---|---|
| Milestone | M3 |
| Size | **S** |
| Model | **Sonnet 5.5** |
| Depends on | BP-12 |
| Plan refs | PLAN §3.8 (weights, tier rules, score bands), §3.2 (`Grade`) |

## Goal
Turn a logical-solver step log into a `Grade`. The tier depends on the hardest level used, adjusted by how often hard steps occur. All thresholds live in one config table.

## Spec

### `src/grading.ts`: the config (changing it bumps `GENERATOR_VERSION`)
```ts
export const LEVEL_WEIGHTS = { 1: 1, 2: 3, 3: 6, 4: 12, 5: 25 } as const;
export interface GradeStats { maxLevel: number; stepsAtLeast: (level: number) => number }  // stepsAtLeast(k) = H(k)
export interface TierRule { tier: Tier; when: (stats: GradeStats) => boolean }
export const TIER_RULES: readonly TierRule[] = [   // evaluated top to bottom, first match wins
  { tier: 'expert', when: (s) => s.maxLevel === 5 || (s.maxLevel === 4 && s.stepsAtLeast(4) >= 2) },
  { tier: 'hard',   when: (s) => (s.maxLevel === 4 && s.stepsAtLeast(4) === 1) || (s.maxLevel === 3 && s.stepsAtLeast(3) >= 2) },
  { tier: 'medium', when: (s) => s.maxLevel === 2 || (s.maxLevel === 3 && s.stepsAtLeast(3) === 1) },
  { tier: 'easy',   when: (s) => s.maxLevel <= 1 },
];
```
Here `H(k)` = the number of steps with level ≥ k. Keep the rules as data plus small predicates, so that they port easily (or encode them as plain objects `{maxLevel, minH, maxH}`; your choice, but document it).

### `src/grader.ts`
```ts
export interface Grade { tier: Tier | 'unrated'; score: number; maxLevel: number;
  techniqueCounts: Partial<Record<TechniqueId, number>>; steps: number }
export interface GradeOptions { allowContradiction?: boolean; enableBandSum?: boolean }
export function grade(b: Board, opts?: GradeOptions): Grade;
export function gradeFromSteps(steps: readonly Step[], status: LogicalResult['status']): Grade;   // pure, for tests and the CLI
```
- `grade` runs `solveLogically` with the default techniques, plus T7 (contradiction) if `allowContradiction`, plus T6 (band-sum) if `enableBandSum`. The list is built from `TECHNIQUE_REGISTRY` in registry order. `maxLevel` is 0 for an empty log. If the status isn't `solved`, the tier is `unrated` (score still computed for diagnostics).
- `score = Σ LEVEL_WEIGHTS[step.level]`.

## Acceptance criteria
- [ ] example5: `{ tier: 'medium', score: 15, maxLevel: 3, steps: 10, techniqueCounts: { 'line-saturation': 9, 'pair-overlap': 1 } }` (one level-3 step, so H(3) = 1, so medium).
- [ ] Table-driven tests for `gradeFromSteps` covering every rule boundary, e.g.:
  - level-1 only → easy
  - one level-2 step → medium
  - exactly one level-3 step → medium
  - two level-3 steps → hard
  - one level-4 step → hard
  - two level-4 steps → expert
  - any level-5 step → expert
  - stuck → unrated
- [ ] The BP-11 and BP-12 technique fixtures each grade to the expected tier.
