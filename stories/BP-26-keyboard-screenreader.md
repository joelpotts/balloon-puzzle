# BP-26 · Keyboard play and screen-reader support

| Field | Value |
|---|---|
| Milestone | M6 |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-25 |
| Plan refs | PLAN §6.4 (keyboard bindings), §6.9 (screen reader, focus, WCAG 2.2 AA) |

## Goal
The whole game can be played with a keyboard alone and with a screen reader.

## Spec

### Roving focus model
- The board has **one tab stop**. It keeps a **cursor cell** `(r, c)`, and focus sits on the piece covering it (`cellPiece`); only that piece's button has `tabindex=0`.
- **Arrow keys** move the cursor out of the current piece in that direction:
  - from the focused piece's edge, step one cell beyond it, staying aligned with the cursor's row (for left/right) or column (for up/down)
  - focus the piece covering that cell
  - at the grid edge, nothing happens
- Keep the cursor's cross-axis coordinate when passing through big pieces, so that moving right then left returns to the same piece.
- `Home` / `End` jump to the first or last piece of the cursor's row. `PageUp` / `PageDown` do the same for the column.

### Bindings

| Key | Action |
|---|---|
| `Space`, `Enter` | primary (remove toggle; cycle in cycle mode) |
| `K`, `.` | secondary (mark toggle) |
| `Backspace`, `Delete` | set UNKNOWN (one move) |
| `Ctrl/Cmd+Z` | undo |
| `Ctrl/Cmd+Shift+Z`, `Ctrl+Y` | redo |
| `H` | hint (hook for BP-29) |
| `C` | check (hook for BP-29) |
| `R` | reset (with the confirm dialog) |
| `?` | show a keyboard help popover |

Global shortcuts fire only while focus is inside PlayView and not in a text input.

### Screen reader
- Board container: `role="application"`, `aria-roledescription="puzzle board"`, with `aria-describedby` pointing at a visually hidden instructions paragraph (from theme strings).
- **Live region:** one shared, visually hidden `aria-live="polite"` element mounted in `App.vue`, written to only through a `useAnnouncer()` composable (`announce(message: string)`) in `src/composables/useAnnouncer.ts`. Other stories (hints, check, win) reuse it. After each move it announces the piece's new state, plus the status of every line that piece touches, e.g.:
  > "Removed. Row 1: satisfied. Column 2: remove 1 more."

  Use theme strings, and keep it short. Undo/redo announce "Undone: …" or "Redone: …".
- The win is announced, and focus moves to the WinDialog heading. Dialogs trap focus and restore it on close.
- ClueCells: already labelled in BP-24. Make them reachable in a "clue reading mode": `Tab` from the board goes to a list of clues.

### Focus visibility
A `:focus-visible` ring of 3 px with contrast ≥ 3:1 against both the piece and the board background.

## Existing code (as built in BP-24/BP-25)
- `PieceView` turns pointer input into `pieceAction` (`'primary' | 'secondary'`); a keyboard Enter/Space click arrives as a click with `detail === 0` and is always primary. Emit `pieceAction` directly for the keyboard actions instead of synthesising clicks.
- Every piece is still a tab stop: roving tabindex and the board's instructions `aria-describedby` are yours to build.
- `ModalDialog.vue` wraps a native `<dialog>` (built-in focus trap). `WinDialog` focuses its "Solved!" heading (`tabindex="-1"`). The win is not announced yet: wire `useAnnouncer` here.
- Store: `useGameStore` has `act(piece, action)`, `undo`, `redo`, `reset`, getters `canUndo`, `canRedo`, `canReset`, `locked`, `solved`, `evaluation`.

## Acceptance criteria
- [ ] Unit tests for the navigation function (`nextFocusPiece(board, cursor, direction)`, a pure helper in `src/a11y/navigation.ts`) on example5 and a 12×12 with large pieces, covering the round-trip property (right then left returns to the same piece when possible).
- [ ] E2E: solve example5 **keyboard-only** (Tab into the board, arrows, Space) and reach the win dialog, in desktop-chromium.
- [ ] The live-region text after a move matches the expected string (E2E reads `textContent`).
- [ ] axe scan of PlayView has no serious or critical violations.
- [ ] Manual check with VoiceOver (macOS Safari) documented in the PR: board instructions read, a move announced, the win announced.

## As built
- `nextFocusPiece(board, cursor, direction)` returns `{ pieceId, cursor } | null` (`null` = nothing changes). Directions: `left right up down rowStart rowEnd colStart colEnd`.
- `BoardView` owns the cursor and the roving tabindex (`PieceView` has a `tabbable` prop) and handles every board key itself. Backspace/Delete emit a new `pieceClear` event, which calls `gameStore.clear(pieceId)`. A screen-reader "activate" still arrives as a `click` with `detail === 0`, handled as primary.
- Global shortcuts (`src/a11y/shortcuts.ts`) are handled on the PlayView root; they are ignored in text inputs and inside dialogs. `H` and `C` do nothing yet: BP-29 adds them in `PlayView.runShortcut`.
- `ThemeStrings.boardInstructions` is new; every theme must provide it.
- Announcements live in `src/a11y/announcements.ts` (`moveAnnouncement`, `historyAnnouncement`); PlayView writes them through `useAnnouncer()`.
- `ModalDialog` now gives focus back to the element that opened it when it is removed.
- The clue list is a visually hidden list (`ClueList.vue`) that appears while it has focus; Tab from the board lands on it.
