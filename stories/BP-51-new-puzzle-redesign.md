# BP-51 · New puzzle page redesign

| Field | Value |
|---|---|
| Milestone | M9 (UI redesign) |
| Size | **S** |
| Model | **Sonnet 5.5** |
| Depends on | BP-42, BP-43 |
| Plan refs | PLAN §6.2 (`NewPuzzleView`), §3.10 (offered sizes and tiers), §6.6 (generation, cancel) |
| Design refs | **New puzzle** board; brief §6 |

## Goal
Rebuild `#/new` with the new controls. The behaviour is unchanged.

## Spec
1. `h1` "New puzzle".
2. **Continue** card, only when an unfinished free-play game exists:
   - an uppercase label "Unfinished"
   - "{N}×{N} · {time} played"
   - **Continue →** (primary link to `#/p/<code>`)
3. `h2` "Make a new puzzle".
   - **Size:** a `UiChoiceGroup` of eight options (5×5 … 12×12), four per row, 52 px tall.
   - For 11 and 12: a dashed note with a screen icon, "Best on a bigger screen. On a phone the squares get small."
   - **Difficulty:** a `UiChoiceGroup` of four options, two per row, 64 px tall.
     - Options that aren't offered (`isOffered`): a striped muted background, a dashed border and struck-through text, plus the line "Not at {N}×{N}".
     - They are not selectable. Their accessible name ends with ", not available at this size".
     - The current rule stays: changing size moves the difficulty to the first one offered.
   - **Start** (primary, full width, 56 px): "Make a {N}×{N} {tier} puzzle".
4. Creating uses the modal dialog (not the in-page daily state):
   - the title "Making a {N}×{N} {tier} puzzle…" with `role="status"`
   - the striped indeterminate bar
   - **Cancel**

   The failure message shows under Start, as today.
5. `h2` "Open a shared puzzle":
   - the label "Puzzle code or link"
   - the input (`inputmode="url"`, no autocorrect)
   - **Open** (ink variant)
   - The error line has a warning icon and the text "That isn't a puzzle code or share link." It is `role="alert"`, and the field gets `aria-invalid` and `aria-describedby`.

## Acceptance criteria
- [ ] Layout and wording match the design at 390×844.
- [ ] Choice groups work with the arrow keys; unavailable tiers are skipped by the arrows and announced as unavailable.
- [ ] Start label follows the selection; generation, cancel and failure behave as before (existing tests updated).
- [ ] Import error wording updated in `parseImportCode` and its tests.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` and `pnpm --filter @game/web e2e` green.
