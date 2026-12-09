# BP-29 · Timer, Check for mistakes, Hints

| Field | Value |
|---|---|
| Milestone | M6 |
| Size | **M** |
| Model | **Sonnet 5.5** (hint wording must faithfully explain engine steps) |
| Depends on | BP-10 (BP-11/12 for all technique texts), BP-25, BP-39 |
| Plan refs | PLAN §3.9 (hints), §4 (techniques + human phrasing), §6.3 (hintsUsed/checksUsed), §6.7 (timer persistence) |

## Goal
A timer that is fair to the player, an optional mistake check, and hints that explain the next logical step in plain language.

## Timer (`src/composables/useGameTimer.ts`)
- Counts only while the tab is visible (`document.visibilityState === 'visible'`) **and** the game isn't solved. Accumulate `elapsedMs` using `performance.now()` deltas, never wall-clock timestamps.
- Persisted with the game (BP-25 save). Shown as `m:ss` (`h:mm:ss` past an hour) in `GameHeader`; hidden if `showTimer` is off (it still counts).
- Freezes at the win.

## Check (`C` key / toolbar button)
- Enabled only when `solution` is known.
- `findMistakes(board, marks, solution)`:
  - none: toast "No mistakes so far"
  - otherwise: highlight those pieces (`mistakes` prop, ⚠ badge) until the next move, and announce "2 mistakes" via the live region
- `checksUsed++`.

## Hint (`H` key / toolbar button)
Enabled only when `solution` is known. Flow (PLAN §3.9):
1. If `findMistakes` returns anything, show "There's a mistake on the board" with a button **Show me**, which highlights the first mistake. Don't compute a logical step.
2. Otherwise, run `nextStep(board, marks, { enabled: all default techniques + 'contradiction' })`. KEPT and REMOVED marks are treated as facts (they're correct, per step 1).
3. Show a `HintBanner`:
   - explanation text
   - highlighted lines (`step.lines`) and target pieces (`step.decisions`)
   - an **Apply** button that applies the decisions as one undoable batch
   - **Close**
4. `hintsUsed++` once per hint request.

## Explanation text (`src/hints/explain.ts`)
`explain(step, board, theme.strings): string`
- Lines are 1-based ("row 4", "column 2"). `{piece}`, `{remove}`, `{removed}` and `{keep}` come from theme strings.
- Templates, filled from `step.detail` (tune the wording, but keep the logic):

| Technique | Template |
|---|---|
| `line-empty-full` (target 0) | "{Line} needs 0, so every {piece} in it must be {removed}." |
| `line-empty-full` (full) | "{Line} needs all {target} squares, so every {piece} in it stays." |
| `line-saturation` (need 0) | "{Line} already has its {target} squares from {kept} {pieces}, so the rest must be {removed}." |
| `line-saturation` (need = cap) | "{Line} needs {need} more squares and the undecided {pieces} cover exactly {need}, so they all stay." |
| `line-saturation` (weight > need) | "{Line} needs {need} more square(s) and this {piece} covers {weight} of them, so it must be {removed}." (PLAN §4 T2) |
| `line-fit` | "{Line} needs {need} more squares from {pieces} covering {weights}: every way to make {need} …" (PLAN §4 T2b) |
| `pair-subset` | "Every undecided {piece} in {A} is also in {B}. {B} needs {needB} and {A} needs {needA}, so the other {pieces} in {B} must {…}." |
| `pair-overlap` | "{B} needs {needB}, so at most {kMax} of the {shared} {pieces} it shares with {A} can stay. {A} needs {needA}, so …" (example5, PLAN §4 T4: "Row 3 needs 1 more square from E, F and I, so at most one of E, F stays. Row 2 needs 2 more from C, E and F, so C must stay and exactly one of E, F stays. That fills row 3, so I goes.") `kMin`/`kMax`/`shared` are only present when A and B are parallel (BP-39); a row+column step needs a generic window text built from `groupWeights`. |
| `triple-window` | "Look at {L1}, {L2} and {L3} together: their counts only work out if …" (list the decisions) |
| `band-sum` | "Rows {a}–{b} together need {total}…" ({a}/{b} = `detail.from + 1` / `detail.to + 1`; `detail.axis` is `0` for rows, `1` for columns; {total} = `detail.remaining`) |
| `contradiction` | "Suppose this {piece} stayed. Then {chain summary} and {brokenLine} would be impossible. So it must be {removed}." (Phrase the inverse when the assumption was "removed".) Data from BP-12: `step.assumption`, `detail.chainPieces` (pieces decided during propagation, in order, at most 20), `detail.chainLength`, `detail.brokenLine` (the lowest-id broken line). |

- If `nextStep` returns `null` (stuck; shouldn't happen for generated puzzles), show "No simple step found. Try Check."

## Existing code (as built in BP-25)
- `Toolbar.vue` has empty `check` and `hint` slots for this story's buttons.
- The timer is not built: `elapsedMs` is saved and restored but never advances.
- Hints and checks must increment `hintsUsed` / `checksUsed` in `useGameStore` and go through its save path (`scheduleSave`, or `flushSave()` when leaving).

## Existing code (as built in BP-27)
- Enable Check and Hint when `game.solution !== null`. `game.analysis.status` is `idle | pending | unique | multiple | none | unverified`, and `game.analysis.grade` is set for unique puzzles. PlayView already shows the non-unique/unverified banners.

## Acceptance criteria
- [ ] Timer unit tests with fake timers and a mocked `visibilityState` (pauses when hidden, freezes at the win).
- [ ] `explain` snapshot tests for every technique, using the BP-11/12 fixtures plus example5's first step.
- [ ] E2E: on example5 with no marks, Hint highlights row 4 and the text mentions row 4; Apply sets J to removed. A second Hint highlights column 3; Apply keeps B, H and M, and one Undo reverts all three. (Updated in BP-39: the example's first step is now `line-saturation` row 4 → pop J. Saturation `detail` is `{ target, kept, need, cap, weights }`; window details add `groupWeights`; `line-fit` needs hint text too.)
- [ ] E2E: make a wrong move, then Hint shows the mistake message; Check marks that piece.
- [ ] `hintsUsed` and `checksUsed` persist with the save.
