# BP-53 · Help page redesign: tutorial first, rules, shortcuts, credits

| Field | Value |
|---|---|
| Milestone | M9 (UI redesign) |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-42, BP-43, BP-44 |
| Plan refs | PLAN §6.2 (`HelpView`), §13.3 (credit text, word for word), §6.11 |
| Design refs | **Help and tutorial** board; brief §8 |

## Goal
Rebuild `#/help` as designed. The tutorial comes first, the rules become a numbered list, and the shortcuts fold away. This also fixes the BP-36 gap where, on phones, the shortcut list pushed the tutorial down.

## Spec
1. `h1` "How to play" (the route stays `#/help`).
2. **In-page navigation** (`nav aria-label="On this page"`): chip links **Tutorial**, **Rules**, **Keyboard** and **Credits**, jumping to `#tutorial`, `#rules`, `#keys` and `#credits`.
   - The app uses hash routing, so jump with `scrollIntoView` and move focus to the section heading. Don't change `location.hash`; that would break routing.
   - `#/help#tutorial` from the first-run card (BP-49) must land on the tutorial.
   - If BP-41 has landed, add **About** for its AI-disclosure section.
3. **Tutorial** card (`id="tutorial"`):
   - an `h2` "Tutorial", with "Step {k} of {n}" on the right (polite live)
   - a **segmented progress bar**, one segment per step: done (ink), current (accent), to do (paper); `aria-hidden`
   - the board, larger: up to 60 px cells
   - the step text: `explain(step)`, then the instruction in **bold**, e.g. "**{Remove} the top one.**"
   - **How to do it**, per input, as a list (`ul aria-label="How to {remove} it"`):
     - Touch: "Tap it. The tool is already on {Remove}."
     - Mouse: "Click it." (keeps use "Right-click it.")
     - Keyboard: "Arrow to it, then press Space." (keeps: "…press K.")

     Refactor `stepInstruction` in `help/tutorialFlow.ts` to return `{ summary, touch, mouse, keyboard }` instead of one string, with updated unit tests.
   - **Start over**. Wrong-move feedback, the done state and the first-puzzle action stay as today, restyled.
4. **Rules** (`id="rules"`): a numbered list of six of our own sentences. This is new wording; never copy Nikoli's text (PLAN §13):
   1. "{Pieces} fill the whole grid. Each one is a rectangle, 1 to 4 squares on a side."
   2. "The number beside a row or above a column says how many of its squares should still have a {piece} on them when you finish."
   3. "A long {piece} counts for more along its length. A {piece} 3 wide adds 3 to its row, but only 1 to each column it crosses."
   4. "{Remove} {pieces} until every number is met exactly. That's the solve."
   5. "Tap or click to {remove} a {piece}, and again to bring it back. Long-press or right-click to mark one you're sure stays. Marking is optional."
   6. "Every puzzle has one answer, and you can always reason your way there. No guessing needed."

   Then an `h3` "What the numbers show": a `dl` with the four clue looks from BP-44 (drawn by the same clue component) and their meanings from the design.
5. **Keyboard** (`id="keys"`): a `<details>` card "Keyboard shortcuts", collapsed by default, holding the full `ShortcutList` (all bindings, not the shortened design list).
6. **Credits** (`id="credits"`):
   - the PLAN §13.3 text **word for word**, as now
   - the sounds note
   - the "Open-source licences" link (now also listing Space Grotesk, from BP-42)
   - the external link keeps `rel="noopener noreferrer"`
7. If BP-41 has landed: an **About this app** section in the same style, after Credits.

### As built in BP-42 and BP-44 (read before starting)
- The tutorial prompt says "highlighted pieces". Since BP-44 that means the pieces with the thick ring ("target"), while involved pieces get a dotted outline, and screen readers hear "part of the hint" for both. Reword the prompt so it matches what's drawn and what's spoken.
- `TutorialBoard` still uses the legacy `--accent`, `--page-bg` and `--page-fg`. Move it to the new tokens. If no other page still uses them after that, remove the legacy tokens from `tokens.css` and the themes' `index.ts`.
- Keep the "About this app" section (BP-41, PLAN §13.4) next to Credits, with its text unchanged.

## Acceptance criteria
- [ ] Layout and order match the design at 390×844; the tutorial is above the fold on 390×844.
- [ ] In-page links scroll and move focus without changing the route (E2E); `#/help#tutorial` deep link works.
- [ ] `stepInstruction` returns per-input text; tutorial tests updated; the tutorial completion E2E passes.
- [ ] Rules use theme words (unit test with the balloons and plain themes); no "Tilepaint" or "Nikoli" outside Credits.
- [ ] Credit text unchanged (existing test).
- [ ] `pnpm lint && pnpm typecheck && pnpm test` and `pnpm --filter @game/web e2e` green.
