# BP-47 · Hint sheet and check feedback

| Field | Value |
|---|---|
| Milestone | M9 (UI redesign) |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-46 |
| Plan refs | PLAN §3.9 (hints), §6.2 (`HintBanner`) |
| Design refs | **Hint open** and **Check found a mistake** boards (the main board with `scene = hint` / `check`); brief §5.6–5.7 |

## Goal
Replace `HintBanner` with the designed hint sheet: one title and one set of actions for each hint outcome. Finish the check feedback (flags and toasts).

## Spec

### 1. Hint sheet
- It is a non-modal bottom sheet (`UiSheet` in plain-region mode, `aria-label="Hint"`). It covers the bottom controls but leaves the board visible.
- At the top: a highlight-coloured bulb tile, an `h2` title, and a close `UiIconButton` ("Close hint").
- Body text: 17 px, line height 1.45.
- Escape closes it, and focus goes back to the board, as today.

| Outcome | Title | Body | Main action | Second action |
|---|---|---|---|---|
| logical step | "Next step" | `explain(step)`, unchanged | "{Remove} it for me" when every decision is a remove, "Keep it for me" when every one is a keep, "Do it for me" when mixed. It runs `applyHint`. | "Got it" closes |
| mistake (not shown yet) | "There's a mistake" | "One of your marks doesn't match the solution. Want to see which one?" | "Show me" (`revealMistake`) | "Got it" |
| mistake (shown) | "Here it is" | "Your mark on the {piece} at row R, column(s) C is wrong. Change it, or undo back to before it." | — | "Got it" |
| no simple step | "No simple step found" | "Nothing can be worked out from one row or column right now. Check your marks for mistakes instead." | "Check" (runs Check and closes the sheet) | "Got it" |

- Running Check from the sheet is new. It counts as a check, as the Check control does.
- The sheet's text is announced when it opens, as today. Asking for a hint again while one is open repeats it without counting.
- The board shows the hint as BP-44 draws it: line band, target ring, involved outline.

### 2. Check feedback
- No mistakes: a toast "No mistakes so far" for 2.2 s.
- Mistakes: a toast "{n} mistake(s) found" for 2.6 s. The mistaken pieces keep their mistake overlay until the next move.
- The toast sits above the hint sheet when the sheet is open.

### 3. Wording lives in one place
All titles and bodies above go into `src/hints/hintSheetText.ts`, using theme strings, with unit tests for the balloons and plain themes. No theme words in core.

### As built in BP-46 (read before starting)
- `HintBanner` still sits in the flow inside `.play-fold`, above `PlayControls`, and takes height from the board while it's open. Replace it with the sheet.
- Toasts are `UiToast`, driven by the hint/share `notice`, inside an `aria-hidden` wrapper (the announcer already speaks them). `.play-fold` sets `--toast-bottom` to 11 rem (tool row shown) or 7.5 rem (cycle mode); raise it while the sheet is open. The auto-dismiss timers live in `useHints` (4 s) and `useShare` (2 s), not in `UiToast`'s `durationMs`.
- The play screen's parts are in `components/play/` (`PlayHeader`, `PlayChips`, `AnalysisNote`, `StatusLine`, `PlayControls`, `PlayIcon`/`playIcons.ts`). Heights come from `useRemainingHeight` (`--play-fold-h`) and the `.board-area` size container (`--board-avail-h`).

### As built in BP-45, BP-51 and BP-53 (read before starting)
- `HintBanner.vue` is now the **only** user of the legacy tokens `--accent`, `--page-bg` and `--page-fg`. When you remove it, also remove those tokens from `src/styles/tokens.css` and the `'--accent'` entries in the themes' `index.ts` (grep first to confirm nothing else uses them).
- Icons: `PlayIcon`/`playIcons.ts` now also has `arrow`, `screen` and `warning` (BP-51). Add a bulb icon there if you need one.
- `BoardView` on the play screen gets `showGrid` and `outlined` from the settings store (BP-45).

## Acceptance criteria
- [ ] The four outcomes render with the titles and actions above (component tests).
- [ ] The apply label follows the step's decisions (unit test).
- [ ] "Check" from the no-step outcome counts as a check and shows the check toast.
- [ ] Escape and close return focus to the board (E2E).
- [ ] Hint and check counters unchanged (existing tests).
- [ ] `HintBanner.vue` removed; no dead code left.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` and `pnpm --filter @game/web e2e` green.
