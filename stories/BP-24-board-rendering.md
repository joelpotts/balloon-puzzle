# BP-24 · Board, pieces and clue rendering

| Field | Value |
|---|---|
| Milestone | M5 |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-04, BP-07, BP-23 |
| Plan refs | PLAN §6.2 (component tree), §6.5 (clue display table), §6.8 (PieceSkin contract), §6.9 (layout sizing, accessibility basics) |

## Goal
Render any puzzle and its current marks responsively, with clue status shown in a colour-blind-safe way. This story is presentational only; input and state come in BP-25.

## Components (`src/components/board/`)

### `BoardView.vue`
- Props: `board: Board`, `marks: Marks`, `evaluation` (from engine `evaluate`), `highlight?: { lines: number[]; pieces: number[] }`, `mistakes?: number[]`, `locked?: boolean`.
- Emits `pieceAction: [pieceId: number, action: 'primary' | 'secondary']` and `pieceFocus: [pieceId: number]` (used by BP-26). Event names are camelCase (see the `feature-development` skill).
- Layout: a CSS grid of `(N+1) × (N+1)`. Row 1 holds the column ClueCells and column 1 the row ClueCells; cell (1,1) is empty.
- Sizing: `--cell: min( (100vw − 2rem) / (N+1), (100dvh − var(--chrome-h)) / (N+1), 56px )`. Pieces never get smaller than the cell grid allows.

### `PieceView.vue`
- A `<button type="button">` positioned with `grid-row: row+2 / span height; grid-column: col+2 / span width`.
- Renders the active theme's `PieceSkin` with props `{ width, height, state, paletteIndex: id % palette.length, highlighted, focused, mistake }`.
- `aria-label` (built from theme strings, 1-based), e.g. "Piece, 2 wide by 1 tall, row 1, columns 1 to 2, undecided".
- `aria-pressed` is not used; the state lives in the label.

### `ClueCell.vue`
Shows the target plus a status indicator that **does not rely on colour** (PLAN §6.5):

| Status | Visual | aria-label |
|---|---|---|
| over | target + small "−k" badge (k = standing − target), neutral colour | "Row 3: needs 2, 4 standing, remove 2 more" |
| exact | target + ✓, success colour | "Row 3: needs 2, satisfied" |
| under | target + ⚠ "+k", error colour | "Row 3: needs 2, only 1 standing, too many removed" |
| broken by marks (kept > target) | ⚠ outline | "…too many marked as kept" |

Use theme strings for "removed" and "kept" wording.

### Plain theme `PieceSkin`
The three states must be distinguishable in **grayscale**:
- UNKNOWN: filled
- REMOVED: dashed outline, empty
- KEPT: filled with a centred ● dot

`highlighted` shows a thick outline, `mistake` a ⚠ corner badge, and `focused` is drawn by the parent's `:focus-visible` ring (3 px).

### Dev wiring
`PlayView` for `#/p/:code`: decode the code on the main thread with `decodeCode`, build the board, and render with all marks UNKNOWN. On a decode error, show "This puzzle code isn't valid" with a link home. (The uniqueness check moves to the worker in BP-27.)

## Acceptance criteria
- [ ] Component tests:
  - example5 renders 14 buttons with the correct grid spans
  - clue statuses and aria labels are right for crafted marks (over, exact, under, broken)
  - `pieceAction` is emitted on click (primary) and contextmenu (secondary)
- [ ] Visual check: a Playwright screenshot of `#/p/AQUFEBEAGACANCFCNDIt` at 360×640 and 1440×900 is committed as a baseline. Clues stay readable and the board fits without horizontal scroll.
- [ ] A 12×12 puzzle at 360 px width fits, with cells ≥ 24 px (assert in E2E via bounding boxes).
- [ ] No "balloon"/"pop" wording in these components (lint from BP-23 passes).
