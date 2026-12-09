# BP-10 · Logical solver loop, T1/T2, `nextStep`

| Field | Value |
|---|---|
| Milestone | M2 |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-04 |
| Plan refs | PLAN §3.6 (logical solver loop), §3.2 (`Step`, `LogicalResult`, `SolveOptions`), §4 (technique table: T1, T2) |

## Goal
A human-style step solver that applies the cheapest available deduction, restarts from the cheapest level after each step, and records an explainable step log. This story delivers the framework plus the two level-1 techniques. Later techniques plug in (BP-11, BP-12).

## Spec

### Types
`TechniqueId`, `Step`, `LogicalResult` and `SolveOptions` exactly as in PLAN §3.2:
```ts
export type TechniqueId = 'line-empty-full' | 'line-saturation' | 'pair-subset'
  | 'pair-overlap' | 'triple-window' | 'band-sum' | 'contradiction';
export interface Step { technique: TechniqueId; level: number; lines: number[];
  assumption?: { piece: number; value: Mark }; decisions: { piece: number; value: Mark }[];
  detail: Record<string, number | number[]> }
export interface LogicalResult { status: 'solved' | 'stuck' | 'contradiction'; marks: Marks; steps: Step[] }
export interface SolveOptions { maxLevel?: number; enabled?: TechniqueId[]; startMarks?: Marks; stepLimit?: number }
```

### Technique plug-in interface (`src/solver/types.ts`, internal; as implemented)
```ts
interface Technique { id: TechniqueId; level: number; find(ctx: SolverContext): Step | null }
interface SolverContext { board: Board; marks: Marks; target: number[]; need: number[]; unknown: number[][] }  // indexed by line id
interface TechniqueEntry { technique: Technique; defaultEnabled: boolean }
```
`need` and `unknown` are refreshed for touched lines after each applied step. `logical.ts` also exports (internally) `createContext`, `copyContext`, `applyStep` and `runLoop(ctx, techniques, stepLimit)`, and `techniques/index.ts` exports `TECHNIQUE_REGISTRY` and `selectTechniques({ maxLevel, enabled })`.

### Registry (`src/solver/techniques/index.ts`)
An ordered array. Order **is part of the generator's output**, so changing it bumps `GENERATOR_VERSION`.
```
level 1: line-empty-full, line-saturation
level 2: pair-subset          (BP-11)
level 3: pair-overlap         (BP-11)
level 4: triple-window, band-sum(disabled by default)   (BP-11, BP-12)
level 5: contradiction        (BP-12)
```

### Loop (`src/solver/logical.ts`), as in PLAN §3.6
```
marks = startMarks ?? all UNKNOWN
loop:
  if any line inconsistent -> return contradiction
  if no UNKNOWN left       -> return solved
  for technique in registry (filtered by maxLevel/enabled), in order:
    step = technique.find(...)  // first hit in canonical order
    if step: apply decisions; push step; continue loop
  return stuck
```
`stepLimit` (default 10,000) is a safety stop that returns `stuck`.

### T1 `line-empty-full`
Applies only to lines with **no decided piece yet**:
- target 0: pop all of the line's pieces
- target = piece count: keep all

`detail: { target, count }`.

### T2 `line-saturation`
For any line with unknowns:
- `need = 0`: pop all unknowns
- `need = |U|`: keep all unknowns

`detail: { target, kept, unknown }`.

Canonical scan order: line ids ascending (rows, then cols). A step decides **all** affected pieces of that one line.

### `nextStep(b, marks, opts)`
Returns the first step the loop would take from `marks`, or `null` if stuck, solved or contradictory.

## Acceptance criteria
- [ ] A puzzle with a 0-target row produces a T1 first step with the right decisions.
- [ ] example5 with `maxLevel: 1` from all-UNKNOWN returns `stuck` with no steps (it needs pair overlap first).
- [ ] example5 with `startMarks` = A and D KEPT (everything else UNKNOWN) and `maxLevel: 1` solves fully, in this order: `col 1 pop J` (line id 5), `col 2 pop E,F,I` (line id 6), `row 3 keep G,H` (line id 2), `col 3 keep B` (line id 7), `row 1 pop C` (line id 0). This matches steps 3–7 of PLAN §4.
- [ ] Wrong `startMarks` (contradicting targets) returns `contradiction`.
- [ ] Deterministic: same input, same step log (deep-equal across 2 runs).
- [ ] Bench: `solveLogically` 10×10 < 20 ms (opt-in test).
