# BP-50 · Play screen on desktop

| Field | Value |
|---|---|
| Milestone | M9 (UI redesign) |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-46, BP-47 |
| Plan refs | PLAN §6.4 (mouse and keyboard), §6.9 (layout, screen reader) |
| Design refs | **Desktop · today's daily** board (1280×820); brief §5.2, §5.8 |

## Goal
From 1024 px wide, lay the play screen out in two columns as designed, and make keyboard and mouse play easier to learn.

## Spec

### 1. Layout (≥ 1024 px; phones and tablets keep BP-46)
- **Left:** the board card (up to 58 px cells, 14 px padding, 6 px shadow).
- **Right column, top to bottom:**
  1. The meta line: "Daily #{n} · {difficultyLabel} · {n}-day streak" (uppercase label), then an `h1` with the long date ("Thursday 10 Dec"). The timer pill and a text **Share puzzle** control sit on the same row.
  2. The **status card**:
     - When a piece has keyboard focus: "Focused: {piece label}".
     - Otherwise: the last move announcement.
     - **This text is visible only** (`aria-hidden="true"`). The design marks it `aria-live`, but screen readers already read the focused piece's label and the `LiveRegion` already speaks moves. Making it live would read everything twice.
  3. The **tool row**: a "Click to" choice group ({Remove} / Keep) with the help text "Click {removes}. Right-click keeps." Hidden in cycle mode.
  4. The **action row**: Undo, Redo, Reset, Check and Hint as text controls, each with a `kbd` hint of its shortcut (`⌘Z`/`Ctrl Z` depending on the platform, `⇧⌘Z`, `R`, `C`, `H`). Show `⌘` on Apple platforms and `Ctrl` elsewhere (helper with unit tests).
  5. **"All clues as text"** `<details>`, **open** by default on desktop. It has two lists, Rows and Columns, with short text: "Row 3: needs 4, 2 too many" / "done" / "1 short" / "kept already too many".
     - Add `clueShortText` next to `clueLabel` in `boardLabels.ts`, with unit tests.
     - The full `clueLabel` stays as the accessible name of each item, so screen readers lose no detail.
  6. A link "Keyboard shortcuts ?" to `#/help#keys`. The `?` key still opens the dialog.
- The hint sheet becomes a card in the right column, below the action row, instead of a bottom sheet. Toasts stay at the bottom centre.

### 2. Unchanged
- Every behaviour from BP-46 and BP-47; only the placement changes.

### As built in BP-43, BP-44 and BP-46 (read before starting)
- The clue list is a collapsed `<details class="clue-details">` ("All clues as text") below the controls; open it on desktop. `.play-fold` is a flex column sized by `--play-fold-h`; on desktop the play column is only capped at 34 rem and centred, so relayout it.
- The desktop header (logo, title and five text links, from 768 px) is done in `components/TopBar.vue`. Don't rebuild it.
- `BoardView` sizes its cells from `--board-avail-h` and caps them at 58 px; it draws its own `UiCard` frame.

### As built in BP-47, BP-48 and BP-49 (read before starting)
- The hint sheet is `components/play/HintSheet.vue`: a non-modal `UiSheet` (`label="Hint"`), `position: fixed` to the bottom edge, `max-width: 40rem`. It emits `resize` (its height) so `PlayView` can raise `--toast-bottom` on the `.toast-slot` wrapper. On desktop, render the same component as a card in the right column (a prop or class on `HintSheet`, not a second component); its content, events and focus behaviour stay. Its wording is in `hints/hintSheetText.ts`.
- The win sheet is `components/play/WinSheet.vue` (modal `UiSheet`, docked at the bottom, max 40 rem). Decide whether to centre it on desktop and report the choice. `components/play/SolvedBar.vue` replaces `PlayControls` once the puzzle is solved (`v-if="game.locked"`); on desktop it takes the action row's place in the right column.
- `composables/useWinSheet.ts` decides when the win sheet opens; `useSolvedSummary.ts` holds the solved time and streak.
- Daily loading, failure and not-started states are `components/daily/*` (`DailyHeading`, `DailyCreating`, `DailyFailed`, `DailyNotStarted`) and `FirstRunCard`. `DailyHeading` repeats `PlayHeader`'s label and `h1` styles; the desktop meta line and long-date `h1` should be shared with it rather than added a third time. `formatLongDate` ("Monday 7 December 2026") is in `daily/formatDaily.ts`.
- The status line under the board (`components/play/StatusLine.vue`, `aria-hidden`) now repeats the hint sheet's text while a hint is open. On desktop it becomes the status card; don't show the hint text twice there.
- Icons: `PlayIcon`/`playIcons.ts` has `hint`, `close`, `arrow`, `screen`, `warning` and the control icons.

## Acceptance criteria
- [x] At 1280×820 the layout matches the desktop board; at 1023 px it falls back to the phone layout (E2E screenshots: `e2e/playDesktop.spec.ts`).
- [x] The status card shows the focused piece while arrow-keying, and is `aria-hidden` (unit tests: `StatusCard.test.ts`, `PlayView.desktop.test.ts`).
- [x] Shortcut hints show `⌘` on macOS and `Ctrl` elsewhere (unit tests: `a11y/platform.test.ts`, `PlayControls.test.ts`).
- [x] `clueShortText` covers all four statuses (unit test); the clue list is open on desktop and collapsed on phone (`PlayView.desktop.test.ts`, `PlayView.screen.test.ts`).
- [x] Keyboard-only solve E2E passes at desktop size (`keyboard.spec.ts` and `playDesktop.spec.ts`).
- [x] `pnpm lint && pnpm typecheck && pnpm test` and `pnpm --filter @game/web e2e` green.

## As built in BP-50
- **Breakpoint:** `useIsDesktop()` (`composables/useMediaQuery.ts`, query `(min-width: 64rem)`) decides in JS, and `PlayView` puts `play--split` on the section. No CSS media query repeats it, so markup and layout cannot disagree. `.play-fold` becomes `display: contents` and its children join a grid on `.play--split`: the board spans every row in column 1, the rest sit in column 2.
- **Heading:** `play/PlayTitle.vue` (label line plus `h1`) is shared by `PlayHeader` and `DailyHeading`. On desktop the label is the meta line (`playMeta()`, with a spoken variant that says "harder half") and the `h1` is `formatWeekdayDate` ("Thursday 10 Dec", as in the design). `formatLongDate` ("Monday 7 December 2026") would not fit the 44 px heading, so it is not used. The chips are not shown on desktop; the meta line replaces them. `DailyHeading` follows, so the heading does not jump when the board arrives.
- **Status card:** `play/StatusCard.vue`, `aria-hidden`, replaces `StatusLine` on desktop. "Focused:" shows only for keyboard focus (`composables/useFocusedPiece.ts`, `:focus-visible`), so a mouse click leaves the move's announcement on the card. It stays empty while the hint card is open (the card says it already). The slot keeps two lines of height so the controls do not move.
- **Controls:** `PlayControls` has `desktop` and `isApple` props. On desktop it drops the icons, adds `kbd` key caps (`aria-hidden`, from `a11y/platform.ts`) and the "Click to" label with its help text. Check's `aria-label` ("Check for mistakes") is dropped on desktop: it no longer contained the visible text (axe `label-content-name-mismatch`).
- **Hint:** `HintSheet` has a `card` prop: in the page flow, all corners rounded, no `resize` reports. `PlayView` renders it after the controls in the DOM (the phone sheet is `position: fixed`, so nothing moves there).
- **Clue list:** `ClueList` has a `visible` prop: Rows and Columns `ol`s in short text (`clueShortStatus`), each `li` named by the full `clueLabel`. The phone list and its keyboard navigation are unchanged. The "Keyboard shortcuts" button stays in the phone `<details>`; desktop has the `#/help#keys` link under it.
- **Win sheet:** not centred on desktop. It stays the docked bottom sheet (max 40 rem), which is already horizontally centred on the page.
- **Tests:** happy-dom is 1024 px wide, so `mountPlayView` (`views/testHelpers.ts`) now stubs `matchMedia` and mounts a phone unless `{ desktop: true }`. The board baselines in `theme.spec.ts` use a 1000×900 viewport, so they stay phone-layout images. `DAILY_HEADING` accepts the long weekday.
