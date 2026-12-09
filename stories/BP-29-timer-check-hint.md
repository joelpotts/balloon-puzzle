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
| `line-empty-full` (full) | "{Line} needs {target} and has exactly {target} {pieces}, so all of them stay." |
| `line-saturation` (need 0) | "{Line} already has its {target} {kept} {pieces}, so the rest must be {removed}." |
| `line-saturation` (need = unknown) | "{Line} needs {need} more and has exactly {need} undecided, so they all stay." |
| `pair-subset` | "Every undecided {piece} in {A} is also in {B}. {B} needs {needB} and {A} needs {needA}, so the other {pieces} in {B} must {…}." |
| `pair-overlap` | "{B} needs {needB}, so at most {kMax} of the {shared} {pieces} it shares with {A} can stay. {A} needs {needA}, so …" (example5: "Row 5 needs 1, so at most 1 of the 2 shared with row 4 can stay. Row 4 needs 2, so the other one in row 4 must stay, and then row 5's extra one goes.") |
| `triple-window` | "Look at {L1}, {L2} and {L3} together: their counts only work out if …" (list the decisions) |
| `band-sum` | "Rows {a}–{b} together need {total}…" ({a}/{b} = `detail.from + 1` / `detail.to + 1`; `detail.axis` is `0` for rows, `1` for columns; {total} = `detail.remaining`) |
| `contradiction` | "Suppose this {piece} stayed. Then {chain summary} and {brokenLine} would be impossible. So it must be {removed}." (Phrase the inverse when the assumption was "removed".) Data from BP-12: `step.assumption`, `detail.chainPieces` (pieces decided during propagation, in order, at most 20), `detail.chainLength`, `detail.brokenLine` (the lowest-id broken line). |

- If `nextStep` returns `null` (stuck; shouldn't happen for generated puzzles), show "No simple step found. Try Check."

## Existing code (as built in BP-25)
- `Toolbar.vue` has empty `check` and `hint` slots for this story's buttons.
- The timer is not built: `elapsedMs` is saved and restored but never advances.
- Hints and checks must increment `hintsUsed` / `checksUsed` in `useGameStore` and go through its save path (`scheduleSave`, or `flushSave()` when leaving).

## Acceptance criteria
- [ ] Timer unit tests with fake timers and a mocked `visibilityState` (pauses when hidden, freezes at the win).
- [ ] `explain` snapshot tests for every technique, using the BP-11/12 fixtures plus example5's first step.
- [ ] E2E: on example5 with no marks, Hint highlights rows 4 and 5, and the text mentions row 4 and row 5. Apply sets D to kept and J to removed; Undo reverts both in one step.
- [ ] E2E: make a wrong move, then Hint shows the mistake message; Check marks that piece.
- [ ] `hintsUsed` and `checksUsed` persist with the save.
