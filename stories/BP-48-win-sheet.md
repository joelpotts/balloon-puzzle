# BP-48 · Win sheet and solved state

| Field | Value |
|---|---|
| Milestone | M9 (UI redesign) |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-46 |
| Plan refs | PLAN §6.2 (`WinDialog`), §6.3 (win), §6.10 (sharing), §7.3 (streak) |
| Design refs | **Win moment** board (the main board with `scene = win`) plus its closed state (the "solved bar"); brief §5.10 |

## Goal
Replace `WinDialog` with the designed win sheet, add the solve time and the week strip, and show a "solved" bar once the sheet is closed.

## Spec

### 1. Win sheet (modal `UiSheet`, highlight background)
1. A big "Solved!" `h2` with the theme's `WinEffect` beside it, which is decorative (`aria-hidden`).
2. A meta line:
   - daily: "Daily #{n} · {Ddd D Mon} · {difficultyLabel}"
   - other puzzles: "{N}×{N} · {tier}" (tier only when known)
3. **Stats:** three tiles in a `dl`: **Time** (the solve time, `m:ss`, tabular), **Hints** and **Checks**. Time is new; PLAN asks for it.
4. **Dailies only:** a card with "{n}-day streak" and a **this-week strip**, an `ol aria-label="This week"` of seven days, Mon to Sun:
   - Each day shows its weekday letter. Solved on the day: the theme's solved glyph (a filled piece). Otherwise empty.
   - Today has a 3 px border. Missed and future days have a dashed border.
   - Each `li` has a full label: "Wednesday: solved on the day", "Tuesday: solved later, not on the day", "Monday: missed", "Thursday, today: solved", "Friday: not yet".
   - Add `weekStrip(date, results)` in `src/daily/` and reuse the `weekGlyphs` logic from `share/dailyShare.ts`, so the strip and the share text always agree. Unit-tested.
5. Actions:
   - **Share result** (primary, full width, dailies only)
   - **Share puzzle** and **New puzzle** side by side
   - **Today's daily**, only when this isn't today's daily
   - "Look at the solved board" (a text-style action that closes the sheet)
6. Share confirmations show as a toast **inside** the sheet, with `role="status"`, because the page behind is inert. This keeps the BP-31 behaviour.

- Focus moves to the "Solved!" heading when the sheet opens. The win is announced, as today.
- `ShareFallbackDialog` can still open on top of the sheet.

### 2. Solved bar (after the sheet closes)
- On a solved puzzle, the bottom controls are replaced by a card:
  - "Solved in {time}", plus " · {n}-day streak" for dailies
  - **Share result** (dailies) or **Share puzzle** (others), and **New puzzle**
- This also shows when a finished puzzle is opened again, **without** opening the win sheet again. Fix this if the current `locked` watcher fires on load (add a test either way).

### 3. Unchanged
- Result recording, the streak rules and the share text format.

### As built in BP-46 (read before starting)
- `WinDialog` still takes `shareNotice`, which is now "Link copied!" for puzzle links (`LINK_COPIED_MESSAGE` in `useShare`) and "Copied!" for result text.
- The bottom controls are `components/play/PlayControls.vue`; hide them once solved and show the solved bar in their place.

## Acceptance criteria
- [ ] Win sheet shows time, hints, checks and the meta line; dailies also show the streak and week strip.
- [ ] `weekStrip` unit-tested, and agrees with `weekGlyphs` for the same data.
- [ ] Opening a finished puzzle shows the solved bar and doesn't open the sheet (unit test plus E2E reload after a win).
- [ ] "Today's daily" hidden on today's daily; shown on an archive daily and on code puzzles.
- [ ] The share toast is visible and announced inside the sheet.
- [ ] `WinDialog.vue` replaced; existing win and share E2E updated and green.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` and `pnpm --filter @game/web e2e` green.

## As built in BP-48 (read before BP-50)
- **Files:** `components/play/WinSheet.vue`, `SolvedBar.vue`, `winMeta.ts`; `composables/useWinSheet.ts` (when the sheet opens) and `useSolvedSummary.ts` (time, streak text, daily date); `daily/weekStrip.ts`. `WinDialog.vue` is gone. `isSolvedOnDay` (in `daily/dailyResults.ts`) is now the one "solved on the day" rule shared by the streak, `weekGlyphs` and `weekStrip`.
- **Opening rule:** the old `locked` watcher opened the sheet whenever `locked` turned on, so a finished daily that finished loading after the screen opened would have shown it again. `useWinSheet` opens only when `locked` turns on while `puzzleKey` stays the same, i.e. for the player's own winning move. Tests: `useWinSheet.test.ts`, `PlayView.win.test.ts`, E2E reload tests in `play.spec.ts` and `daily.spec.ts`.
- **`weekStrip(date, results, today = date)`:** `date` is the puzzle's date and sets the week and the "not yet" days (the same rule as `weekGlyphs`); `today` only picks the day marked as today, so an archive daily does not label its own date "today". On an archive daily from an earlier week no day is marked today.
- **Solved glyph:** the theme's own `PieceSkin` (standing state) drawn in the day box; no new theme field. The `WinEffect` sits in the heading row (the balloons theme's confetti is fixed and decorative).
- **Meta line:** `playHeading` plus `difficultyLabel`, so a daily reads "Daily #29 · Mon 4 Jan · 6×6 · Easy" (the design's "8×8 Medium+" is written "8×8 · Medium+", as everywhere else).
- **Toast in the sheet:** a `UiToast` (`role="status"`) rendered inside the dialog while `shareNotice` is set. Its text is also announced through the live region by `useShare`.
- **Solved bar:** replaces `PlayControls` (`v-if="game.locked"`), same `fold-controls` slot. Undo, Redo, Reset, Check and Hint are not shown once solved, and the H, C and R shortcuts do nothing.
- **Desktop (BP-50):** the sheet is the docked bottom `UiSheet` (max 40 rem wide) at every width; BP-50 may want it centred on desktop. The solved bar uses the same slot as the controls.
- **Text button:** "Look at the solved board" is a local underlined `<button>`; there is no text variant of `UiButton` yet.
