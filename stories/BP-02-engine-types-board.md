# BP-02 · Engine core types, versions, board and validation

| Field | Value |
|---|---|
| Milestone | M1 |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-01 |
| Plan refs | PLAN §2 (domain model, structural facts), §3.1 (core types), §3.2 (board & validation API), §3.3 (validation rules) |

## Goal
Define the engine's data model and the `Board` (puzzle plus derived line/piece indices) that every other engine module builds on. Add strict validation for untrusted puzzles.

## Scope
**In:** `src/types.ts`, `src/version.ts`, `src/board.ts`, with exports in `src/index.ts`.
**Out:** JSON file format parsing (BP-06), rules (BP-04).

## Spec

### Types (`types.ts`)
Implement exactly as in PLAN §3.1:
- `Mark = { UNKNOWN: 0, REMOVED: 1, KEPT: 2 } as const`, plus type `Mark`
- `Piece { id, row, col, width, height }`
- `Puzzle { size, pieces, rowTargets, colTargets }`
- `Solution = boolean[]`, `Marks = Mark[]`
- `Axis`, `LineRef { axis, index }`, `Tier`
- `Board { puzzle, lines, linePieces, pieceLines, cellPiece }`
- `Result<T, E>`, `EngineError { code, message, path? }`

Line ids: rows `0..N-1`, then cols `N..2N-1`. `lines[id]` gives the `LineRef`.

### Versions (`version.ts`)
`ENGINE_VERSION = "0.1.0"` (keep in sync with package.json; add a unit test that compares them by importing the JSON in the test only), `GENERATOR_VERSION = 1`, `FORMAT_VERSION = 1`.

### Board
- `buildBoard(p: Puzzle): Board` computes:
  - `cellPiece[r*N+c]`
  - `linePieces[lineId]`, ascending piece ids
  - `pieceLines[pieceId]`, ascending line ids
  - A piece touches row `r` iff `row ≤ r < row+height`, and column `c` iff `col ≤ c < col+width`.
  - It **throws** if the puzzle is invalid (programmer error); callers with untrusted data call `validatePuzzle` first.
- `validatePuzzle(p: unknown): Result<Puzzle>` performs structural validation of an in-memory object. Error codes:
  - `BAD_SHAPE`: not an object, wrong field types, non-integers
  - `BAD_SIZE`: size outside `3..15`
  - `PIECE_OUT_OF_BOUNDS`
  - `PIECE_TOO_LARGE`: width or height outside `1..4`
  - `OVERLAP`: with `path` like `pieces[3]`
  - `GAP`: a cell is not covered
  - `NOT_CANONICAL`: pieces not sorted by `row*N+col` of the top-left cell, or `id !== index`
  - `BAD_TARGETS`: wrong length, or values outside `0..N`
  - `TOO_MANY_PIECES`: more than 225
- `tilingFromCells(size, cellPiece: number[]): Result<Piece[]>` converts a per-cell piece-label grid into canonical pieces. It validates that each label forms a solid rectangle, then renumbers in canonical order. This is useful for hand-written test fixtures.

### Structural facts to assert in tests (PLAN §2)
- A row and a column share at most one piece (the one at their intersection).
- No two pieces have identical `pieceLines`.

## Fixture
Add `test/fixtures/example5.ts` exporting the PLAN §3.3 example as a `Puzzle`. Pieces `[row, col, w, h]` in canonical order:
```
[0,0,1,1],[0,1,2,2],[0,3,1,2],[0,4,1,1],[1,0,1,2],[1,4,1,2],[2,1,1,1],
[2,2,1,1],[2,3,1,2],[3,0,3,1],[3,4,1,1],[4,0,1,1],[4,1,3,1],[4,4,1,1]
```
Row targets `[3,4,2,1,4]`, column targets `[2,3,4,3,2]` (in cells), solution keep = `01101001001011` (pieces B C E H K M N). Every later story reuses this fixture. *Updated in BP-39 (clues count cells; PLAN §3.3 example replaced).*

## Acceptance criteria
- [ ] All types and functions above are exported from `src/index.ts` with TSDoc comments.
- [ ] Each validation error code has at least one unit test.
- [ ] `buildBoard(example5)` gives, e.g., `linePieces[row 4] = [8,9,10]` (I, J, K) and `linePieces[row 5] = [11,12,13]` (L, M, N), 0-based row ids 3 and 4.
- [ ] A property test (random valid tilings from a simple generator in the test) asserts both structural facts.
- [ ] No lint or type errors under the engine purity rules.
