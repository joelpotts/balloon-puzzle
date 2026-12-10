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
