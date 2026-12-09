# BP-34 · Help, interactive tutorial, credits

| Field | Value |
|---|---|
| Milestone | M8 |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-24, BP-25, BP-39 (BP-29 for hint text reuse) |
| Plan refs | PLAN §6.2 (HelpView: RulesSection, TutorialBoard, CreditsSection), §13 (origin, credit text, rules for the build) |

## Goal
Teach the rules in our own words with a short interactive tutorial, and give proper credit to the puzzle's origin.

## Spec

### `RulesSection`
Written in **our own words**. Never copy or closely paraphrase Nikoli's text (PLAN §13.3). Use theme strings so that it re-themes. Draft (edit freely, keep it short):
> The grid is filled with {pieces} of different sizes. Each row and column has a number: how many of its squares must still be covered by standing {pieces} at the end.
> A {piece} counts every square it covers in a line, so a long one counts more in its own row than in each column it crosses.

(Draft updated in BP-39: clues count cells, PLAN §0/§2.)
> {Remove|cap} {pieces} until every number is exactly right. Tap to {remove}; long-press or right-click to mark one you're sure should stay.
> Every puzzle has exactly one solution, and you never need to guess.

Below the text: a compact keyboard shortcut table (from BP-26) and a clue-status legend (−k / ✓ / ⚠, from BP-24).

### `TutorialBoard` (interactive)
- An **original** 4×4 puzzle (not from any published source). Create it with the engine:
  - unique (`countSolutions = 1`)
  - solvable with **T1/T2 only**
  - 6–8 pieces, including at least one 1×3 or 2×2
  - Commit it as `src/help/tutorialPuzzle.json`, with a test asserting these properties.
- A guided flow of 3–5 steps:
  1. Each step highlights a line and shows a sentence (reuse `explain()` from BP-29 on `nextStep`).
  2. The player makes the move.
  3. A wrong move shows "Not quite, try again" and auto-undoes.
- It ends with "You've got it!" and a button to start a 6×6 easy puzzle.
- It uses the real BoardView and store logic in an isolated store instance (it must not overwrite the player's saved games).

### `CreditsSection`
- Exact text from PLAN §13.3:
  > Balloons is based on **Tilepaint**, a logic puzzle published by Nikoli Co., Ltd., with original puzzles and presentation. Learn the original: https://www.nikoli.co.jp/en/puzzles/tilepaint/.
  > Balloons is not affiliated with or endorsed by Nikoli.

  (Updated 2026-12-09 with the rule change; PLAN §13.3 is the source. BP-18's `packages/engine/test/readme.test.ts` already checks both READMEs against PLAN.)
- The link is a plain `<a href="https://www.nikoli.co.jp/en/puzzles/tilepaint/" target="_blank" rel="noopener noreferrer">`. Nothing is loaded from nikoli.co.jp at runtime (no images, no embeds).
- Also list third-party licenses: sound assets (BP-32 `LICENSES.md`) and a link to the open-source dependency licenses. Generate `licenses.txt` at build time with a small script, or use `rollup-plugin-license`, and justify the choice in the PR.
- **Never** use "Tilepaint" or "Nikoli" anywhere else in the UI (titles, meta tags, app name).

### First-run
On the very first visit (no `bp:*` keys), Home shows a dismissible "New here? Learn in 1 minute" card that links to `#/help`.

## Existing code (as built in BP-29)
- Hint text lives in `src/hints/explain.ts` (`explain(step, board, strings)`) with shared phrases in `src/hints/phrases.ts`; reuse them in the tutorial rather than writing new wording. Check and Hint buttons are rendered by `Toolbar.vue` (no slots any more); `KeyboardHelp` lists H and C.

## Acceptance criteria
- [ ] Tutorial puzzle property test (unique, T1/T2-only, size constraints).
- [ ] E2E: complete the tutorial by following its prompts, then the final CTA starts a puzzle; a wrong move is auto-undone.
- [ ] Credits text matches PLAN §13.3 word for word (unit test against a constant shared with the README check from BP-18).
- [ ] The tutorial doesn't modify `bp:v1:game:*` or the games-index (E2E checks localStorage before and after).
- [ ] Rules text re-themes correctly with Bubble wrap (BP-33) when that's merged.
