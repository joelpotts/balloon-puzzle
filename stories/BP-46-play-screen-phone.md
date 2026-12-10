# BP-46 · Play screen layout (phone first)

| Field | Value |
|---|---|
| Milestone | M9 (UI redesign) |
| Size | **L** |
| Model | **Sonnet 5.5** |
| Depends on | BP-43, BP-44 |
| Plan refs | PLAN §6.2 (`PlayView` tree), §6.4 (input), §6.9 (layout and screen reader), §6.10 (share puzzle), §7.4 (schedule) |
| Design refs | **Today's daily · playing** board (`scene = play`); brief §3.2, §4.2, §5.3–5.5, §5.8–5.9 |

## Goal
Rebuild `PlayView` to the phone design. The game logic stays the same; only the layout and controls change. The hint sheet (BP-47), the win sheet (BP-48), the loading and failure states (BP-49) and the desktop layout (BP-50) build on this.

## Spec

### 1. Header area
- **Daily:**
  - an uppercase label "Daily #{number}"
  - an `h1` with the date, short form, e.g. "Thu 10 Dec"
- **Generated or shared puzzle:**
  - the label "Puzzle"
  - an `h1` of "{N}×{N}", plus the difficulty when it is known (analysis or hand-off grade)
- **Right side:**
  - The **timer** pill (clock icon plus `m:ss`), only when "Show timer" is on. It has `role="timer"` and an `aria-label` of the time in words ("Time played: 4 minutes 32 seconds"). The label must not be live: don't announce every second.
  - A **share puzzle** `UiIconButton` (share icon, label "Share puzzle"). This moves Share puzzle out of the bottom controls.
- **Chips row:**
  - **Size and difficulty:** "8×8 · Medium". Add a trailing **"+"** when the daily slot has a `minScore` (the harder half of the band); its `aria-label` is "8 by 8, medium, harder half". Generated puzzles show their tier when known.
  - **Streak** (dailies only): the theme streak glyph plus "{n}-day streak".
- Add a helper `difficultyLabel(params)` in `src/daily/formatDaily.ts`, with unit tests.

### 2. Board
- `BoardView` (BP-44) in its card. Tell it the height left after the header and the controls, so the board never pushes the controls off screen. Cells are never under 24 px (WCAG 2.2 target size). **User decision, replaces the old "every size up to 10×10 fits a 360×640 phone without scrolling":** a board that does not fit keeps 24 px cells and the page scrolls vertically, never sideways. An 8×8 at 390×844 still fits without scrolling.

### 3. Status line under the board
- One line, at least 40 px tall, showing the **latest move announcement** (the same text `useAnnouncer` speaks), e.g. "Popped. Row 1: satisfied. Column 2: 1 square too many."
- It is a visible copy for sighted players. Make it `aria-hidden="true"`, because the app-wide `LiveRegion` already speaks it. One spoken source avoids double announcements.
- When the tool changes: "Tool: {Remove}. Long-press {keeps}." / "Tool: Keep. Long-press {removes}." (theme words).

### 4. Bottom controls (stick to the bottom of the screen on phones)
- **Tool row:**
  - A label "Tap to" and a two-option `UiChoiceGroup` with icons: **{Remove}** (burst icon) and **Keep** (pin icon), in theme words.
  - The selected option is pressed with the accent fill. The group is labelled by "Tap to".
  - Hide it in cycle mode, as today.
- **Action row:** five equal controls, each with an icon above a text label:

  | Control | Icon | Notes |
  |---|---|---|
  | Undo | arrow | |
  | Redo | arrow | |
  | Reset | circular arrow | |
  | Check | magnifier with tick | accessible name "Check for mistakes" |
  | Hint | bulb | highlight fill |

  - Unavailable controls use the disabled style and the `disabled` attribute.
  - Keep the `aria-keyshortcuts` attributes.
- **Reset confirm** (dialog):
  - title "Start over?"
  - text "This clears every move on the board. You can undo it straight after."
  - actions **Cancel** and **Clear board** (ink variant)

  After a reset, the status line shows "Board cleared. Undo brings your moves back." The R shortcut opens the same dialog.
- **Toasts** ("Copied!", "Link copied!", "No mistakes so far", "N mistakes found") use `UiToast`, placed just above the controls. They replace the current notice paragraphs. The announcements don't change.

### 5. Clue overview and shortcuts on phones
- The clue text list (`ClueList`) stays for screen-reader users. On phones it goes below the controls, as a collapsed `<details>` "All clues as text", so it doesn't take up screen space. BP-50 opens it on desktop.
- The `?` shortcut still opens the keyboard help dialog. The visible "Keyboard shortcuts" button moves into the `<details>` area on phones.

### 6. First-run card and analysis notes
- These keep their current behaviour. Restyle them as cards. BP-49 handles the first-run card's final design.
- The analysis notes (multiple, none or unverified solutions) become a paper card with a dashed border, between the chips and the board.

### 7. Unchanged
- All game logic, shortcuts, announcements, autosave, the timer and drag-paint.
- Share puzzle builds the same URL; the toast text becomes "Link copied!" for puzzle links and stays "Copied!" for result text.

### As built in BP-43 and BP-44 (read before starting)
- The header is `components/TopBar.vue`. Pages sit in `.page-container` (`styles/global.css`), and `App.vue` handles the safe areas.
- `BoardView` draws its own `UiCard` frame. It sizes cells from `--board-avail-h` (default `100dvh - var(--chrome-h)`): set it on an ancestor to the height left above the controls. Cells are `min(width/(N+0.9), height/(N+0.9), 58px)`.
- The hint highlight is `{ lines, pieces: { target, involved } }` (`components/board/boardHighlight.ts`, `highlightFromStep`). A revealed mistake is drawn only as a mistake (`shownMistakes`).
- BP-44's 360×640 layout check sets `--board-avail-h` itself, so it doesn't prove the real play page fits. This story's check must use the real page.

### As built in BP-46 (read before BP-47 to BP-50)
- **Files:** `components/play/` holds `PlayHeader`, `PlayChips`, `StatusLine`, `PlayControls` (tool row, action row, "Start over?" dialog), `AnalysisNote`, `PlayIcon` (+ `playIcons.ts`), `playHeading.ts` and `toolStatus.ts`. `Toolbar`, `ToolToggle`, `GameHeader` and `daily/DailyHeader` are gone. `FirstRunCard` is a highlight `UiCard`.
- **Height:** `PlayView` measures the space below the top bar (`composables/useRemainingHeight`) and sets `--play-fold-h` on `.play-fold`, a flex column that holds header, chips, notes, `.board-area`, hint banner and `PlayControls` (`margin-top: auto`). `.board-area` is a size container and sets `--board-avail-h: calc(100cqh - 3.125rem)` (the 3.125 rem is the status line). Its `min-height` keeps cells at 24 px (user decision: never smaller, any size), so below that the page scrolls vertically. `useRemainingHeight` and the container are the only height logic; BP-50 can switch `.play-fold` to a grid.
- **Clues (after the first merge):** `ClueCell` has an outer size container and an inner `.clue-box`; boxes in tracks under 32 px are compact (1 px margin and border, 10 px target, 9 px tag), and the lane is `max(0.9 cell, 20px)`. The board card is 6 px padded on phones so that a 12×12 at 360 px wide gets 24 px cells.
- **Below the fold:** `<details class="clue-details">` ("All clues as text") holds `ClueList` and the "Keyboard shortcuts" button. It is closed; BP-50 opens it on desktop. The controls are not `position: sticky`: they sit at the bottom of the first screen.
- **Hint banner:** `HintBanner` still renders in the flow above the controls and takes height from the board while open. BP-47 replaces it.
- **Toasts:** `PlayView` shows `notice` (hints) or `shareNotice` in a `UiToast` inside an `aria-hidden` wrapper, because the announcement is spoken already. `useShare` now confirms puzzle links with "Link copied!" (`LINK_COPIED_MESSAGE`). `--toast-bottom` is 11 rem (tool row shown) or 7.5 rem.
- **Status line:** `PlayView` copies `useAnnouncer().message` into `statusText` (cleared when the puzzle changes). The tool toggle announces `toolStatus(tool, strings)`. The reset announcement is now "Board cleared. Undo brings your moves back."
- **Headings:** the `h1` is the date (daily) or "N×N" (other puzzles) once the board shows. While loading or after a failure it stays "Daily puzzle" or "Play". E2E uses `DAILY_HEADING` from `e2e/support/dailyExpectations.ts` for both.
- **Tab order:** the clue list is last and collapsed, so Tab leaves the board for the tool row. The themes' `boardInstructions` now say "Tab leaves the board for the controls."

## Acceptance criteria
- [ ] Layout matches the play board of the design at 390×844, for daily and code puzzles.
- [ ] `difficultyLabel` unit-tested, including "+" for Tue, Thu, Sat and Sun.
- [ ] Timer: `role="timer"`, a label in words, not live, and hidden when the setting is off.
- [ ] Status line shows the last announcement, and the screen reader hears it once (unit test: the status line is `aria-hidden`).
- [ ] Cells are at least 24 px on every size; a 10×10 at 360×640 may scroll vertically but never sideways, every control is reachable and the board does not overlap the controls (E2E). An 8×8 at 390×844 fits without scrolling (E2E). Clues stay readable: every clue's target and tag lie inside its box on a 10×10 and a 12×12 at 360×640 (E2E). Changed by the user's decision after BP-46 shipped.
- [ ] Reset confirm with the new wording; the R shortcut opens it.
- [ ] Toasts replace the notice paragraphs; announcements unchanged.
- [ ] All existing PlayView, keyboard, hint, check, share and daily E2E tests pass, with only selectors and wording updated.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` and `pnpm --filter @game/web e2e` green.
