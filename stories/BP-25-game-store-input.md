# BP-25 · Game store, pointer input, undo/redo, win, autosave

| Field | Value |
|---|---|
| Milestone | M5 |
| Size | **L** |
| Model | **Sonnet 5.5** |
| Depends on | BP-05, BP-24 |
| Plan refs | PLAN §6.3 (stores, win, reset), §6.4 (input model), §6.7 (persistence), §11 Q1–Q3 |

## Goal
Make the board playable with mouse and touch: state transitions, undo/redo/reset, win detection, and automatic save and restore. This completes **Milestone M5 (minimal playable web)**.

## Spec

### `useGameStore` (Pinia)
- **State:**
  - `board`, `marks: Marks`, `history: History`
  - `source: { kind: 'daily', date } | { kind: 'code', code }`
  - `puzzleKey` (`daily-YYYY-MM-DD` or the code)
  - `solution?: Solution` (filled by BP-27; for now, compute it with `countSolutions` on the main thread when the board has ≤ 60 pieces, otherwise leave it undefined)
  - `elapsedMs`, `hintsUsed`, `checksUsed`, `completedAt?`
- **Getters:** `evaluation` (engine `evaluate`), `solved`, `canUndo`, `canRedo`.
- **Actions:** `load(source, board)` (restores a save if present), `act(piece, action)`, `undo()`, `redo()`, `reset()`.
- **All mutations go through engine functions** (`applyBatch`, `pushBatch`, `undo`, `redo`, `resetBatch`). No game logic in the store.

### State transitions (PLAN §6.4)

| Action | UNKNOWN → | REMOVED → | KEPT → |
|---|---|---|---|
| primary (remove toggle) | REMOVED | UNKNOWN | REMOVED |
| secondary (mark toggle) | KEPT | KEPT | UNKNOWN |
| cycle mode (primary only) | REMOVED | KEPT | UNKNOWN |

`// OPEN-QUESTION Q3` marks the input-model default.

### Input wiring
- **Mouse:** left click = primary; right click (`contextmenu`, preventDefault on the board only) = secondary.
- **Touch:**
  - A **tool toggle** in the toolbar (`Remove` / `Mark`, labels from theme strings) decides what a tap does.
  - **Long-press 400 ms** applies the other action. Cancel it if the pointer moves > 8 px.
  - The board uses `touch-action: manipulation` and suppresses the context menu and text selection.
- **Settings `inputMode: 'cycle'`** makes tap/click cycle as in the table, with right-click/long-press still the secondary action.

### Toolbar (`Toolbar.vue`)
- Undo, Redo, Reset (confirm dialog: "Clear all your moves?"; the reset is one undoable batch), and the ToolToggle.
- Disabled states follow the getters.
- Hidden slots for Check and Hint (BP-29).

### Win
- When `solved` turns true:
  - set `completedAt`
  - lock the board (`locked` prop; further actions are ignored; Undo is disabled after a win)
  - show `WinDialog` (basic: "Solved!", a "New puzzle" button, a "Home" button)
- **Win = every line's standing count equals its target.** KEPT marks are not required (Q2).

### Autosave (PLAN §6.7)
- Save `bp:v1:game:<puzzleKey>` = `{ marks: string /* digits 0/1/2 */, history, elapsedMs, hintsUsed, checksUsed, completedAt?, savedAt }`.
- Saving is debounced 300 ms after each change and also forced on `visibilitychange` (hidden) and `pagehide`.
- Update the games-index LRU. On `load`, validate the saved marks length against the board; discard a mismatched save.

## Existing code (as built in BP-24)
- `PlayView.vue` (`#/p/:code`) decodes the code and renders `BoardView` with throwaway all-UNKNOWN marks (marked with a comment). Replace them with the game store's marks.
- `BoardView` emits `pieceAction: [pieceId, action]` (`PieceAction` = `'primary' | 'secondary'`, in `src/components/board/pieceAction.ts`) and `pieceFocus: [pieceId]`. It accepts `highlight { lines (line ids: rows then columns), pieces }`, `mistakes` (piece ids) and `locked`.
- Every piece is currently a tabbable `<button>`: roving tabindex and the board's instructions `aria-describedby` are not built yet (BP-26).
- Label helpers live in `src/components/board/boardLabels.ts` (`clueDisplay`, `clueLabel`, `pieceLabel`); component test helpers in `testHelpers.ts`.

## Acceptance criteria
- [ ] Store unit tests: every transition in the table; undo/redo; reset undoes as one step; the win locks the board; save/restore round-trip; a corrupt save is ignored.
- [ ] E2E (all Playwright projects): open `#/p/AQUFEBEAGACANCFCNDIt`, remove A, D, F, G, I, J and L by click/tap, and the win dialog appears. Reload mid-solve and the marks are restored.
- [ ] E2E touch: long-press marks a piece as KEPT, and the tool toggle switches tap behaviour.
- [ ] Clicking a piece updates the board in < 16 ms (Performance API measure in a component test, or a manual note in the PR).

## As built (BP-25)
- `puzzleKey` is a getter on `useGameStore` (derived from `source`), not state. Extra getters: `locked` (win), `canReset`. `flushSave()` is exported for BP-29 and tests.
- `BoardView` and `PieceView` gained a `touchTool?: PieceAction` prop (what a touch tap does). The `pieceAction` emit is unchanged: PieceView turns touch taps, long-presses, mouse clicks and key presses into `'primary'` / `'secondary'` itself (a key press is a `click` with `detail === 0`). BP-26 keyboard handling can emit `pieceAction` directly.
- Long-press lives in `src/composables/useLongPress.ts`; the reset confirm and win dialogs share `ModalDialog.vue` (native `<dialog>`; focus lands on the "Solved!" heading).
- "New puzzle" and "Home" in `WinDialog` both go to `#/` until BP-28 adds a new-puzzle route.
- The unique-solution check on load (<= 60 pieces, `nodeLimit` 100000) runs on the main thread until BP-27 moves it to the worker; `elapsedMs` is saved and restored but nothing advances it yet (BP-29 owns the timer).
- `eslint.config.js`: `Toolbar` added to the `vue/multi-word-component-names` ignores (name fixed by PLAN §6.2).
