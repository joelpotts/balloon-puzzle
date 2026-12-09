# BP-04 · Rules: targets, evaluate, win, mistakes

| Field | Value |
|---|---|
| Milestone | M1 |
| Size | **S** |
| Model | **Haiku 5.5** |
| Depends on | BP-02 |
| Plan refs | PLAN §2 (terminology: standing = UNKNOWN + KEPT), §3.2 (rules API), §11 Q1/Q2 (status semantics, win condition) |

## Goal
Pure rule functions used by the solver, the CLI and the UI on every click.

## Spec (`src/rules.ts`)
```ts
export function computeTargets(b: Board, kept: Solution): { rows: number[]; cols: number[] };
export interface LineEval {
  line: LineRef; target: number;
  standing: number;   // count of pieces in the line with mark UNKNOWN or KEPT
  kept: number; unknown: number;
  status: 'under' | 'exact' | 'over';   // standing < / = / > target
  broken: boolean;    // provably wrong: kept > target || standing < target
}
export function evaluate(b: Board, marks: Marks): { lines: LineEval[]; solved: boolean };
export function isSolved(b: Board, marks: Marks): boolean;
export function findMistakes(b: Board, marks: Marks, solution: Solution): number[];
```
- A piece counts its **cells** in each line it touches: its width in every row it crosses and its height in every column (a horizontal 1×3 counts 3 in its row and 1 in each of its 3 columns). *Updated in BP-39 (clues count cells; PLAN §3.3 example replaced).*
- `isSolved`: every line has `standing === target`. **KEPT marks are not required** (PLAN §11 Q2 default; add `// OPEN-QUESTION Q2`).
- `findMistakes`: ascending piece ids where `(mark === REMOVED && solution[id])` or `(mark === KEPT && !solution[id])`. `UNKNOWN` is never a mistake.
- `evaluate(...).lines` follows line-id order (rows, then cols).
- Performance: `evaluate` on 12×12 must take < 0.2 ms. Use plain loops over `board.linePieces`, no allocations per piece beyond the result.

## Acceptance criteria
- [ ] Brief examples as tests: a horizontal 1×3 counts 3 for its row and 1 for each of its 3 columns; a 2×2 counts 2 in each of its 2 rows and 2 columns.
- [ ] Example fixture (`example5`): `computeTargets` with keep `01101001001011` gives rows `[3,4,2,1,4]` and cols `[2,3,4,3,2]`.
- [ ] Solution marks (`KEPT` for kept, `REMOVED` for others) give `isSolved === true`. The same with every kept piece left `UNKNOWN` is also solved.
- [ ] Flipping any single piece of the solution gives `!isSolved` (example5).
- [ ] Status and `broken` are tested for under, exact, over and kept > target.
- [ ] A micro-benchmark test (skipped in CI by default, `it.skip` toggled with an env var) records the 12×12 `evaluate` timing.
