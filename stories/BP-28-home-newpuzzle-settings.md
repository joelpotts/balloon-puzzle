# BP-28 · Home, new puzzle, continue, settings

| Field | Value |
|---|---|
| Milestone | M6 |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-25, BP-27 |
| Plan refs | PLAN §6.2 (HomeView, SettingsView), §6.7 (games-index, clear data), §6.9 (size cap note), BP-21 `OFFERED` |

## Goal
The home screen for free play, plus the settings screen.

## Spec

### `HomeView`
- **`DailyCard`:** a placeholder slot in this story ("Daily puzzle coming soon"); BP-30 fills it.
- **`ContinueCard`:** shows the most recent *unfinished* game from `bp:v1:games-index` (size, difficulty if known, elapsed time) with a Continue button. Hidden if there's none.
- **`NewPuzzlePanel`:**
  - `SizePicker`: 5–12, segmented or select.
  - `DifficultyPicker`: easy / medium / hard / expert, using theme-neutral labels.
  - Combinations where `!isOffered(size, tier)` (engine, BP-21) are disabled with a tooltip "Not available at this size". If BP-21 isn't merged yet, allow all combinations behind a TODO.
  - For sizes > 10 on viewports < 400 px wide, show the note "Best on a bigger screen" (it doesn't block).
  - **Start:** seed = 8 random chars from `crypto.getRandomValues` (in the app, not the engine) mapped to `[A-Za-z0-9]`. Call `worker.generate(seed, { size, tier })`, then `router.push('#/p/' + code)`, and pass the already-known solution and grade to the store to skip re-analysis.
  - Remember the last-used size and tier in settings.
- **`ImportCodeField`:** accepts a bare code, `…/#/p/<code>` or a full URL. Extract the code with a regex on `/#\/p\/([A-Za-z0-9_-]+)/` or the bare-code alphabet, and navigate. Show an inline error for invalid input.

### `SettingsView` (persisted via `useSettingsStore`)
- Theme select (lists registered themes)
- Input mode (Tool + long-press / Tap cycles)
- Sound on/off (no effect until BP-32)
- Reduced motion (System / On / Off)
- Show timer
- **Clear all data:** a confirm dialog explaining that it deletes progress, daily results and streaks; then `storage.clearAll()` and a reload

### Store integration
`useGameStore.load` accepts optional `{ solution, grade }` so that freshly generated puzzles don't run `analyse` again.

## Existing code (as built in BP-25)
- `WinDialog.vue`'s "New puzzle" and "Home" buttons both go to `#/` for now. Point "New puzzle" at the new-puzzle flow.

## Existing code (as built in BP-27)
- `useEngineWorker()` (`src/engine/useEngineWorker.ts`) gives `generate(seed, params)`, `analyse(code)` and `cancel()`; rejections are `EngineWorkerError` with `code` `CANCELLED`, `TIMEOUT` or `WORKER_ERROR`.
- `GeneratingOverlay.vue` (shows after 150 ms, Cancel) and the temporary route `/p/new?size=&tier=&seed=` with `GeneratePuzzleView.vue`: replace that view with the real New puzzle screen, keep (or move) the E2E in `e2e/worker.spec.ts` that cancels a 12×12 expert generation (seed `d`).
- After generating, the app redirects to `/p/<code>` and analyses the code again; pass the solution you already have to skip that (follow-up from BP-27).

## Acceptance criteria
- [ ] Component tests: offered/disabled combinations; ImportCodeField parsing (bare code, hash URL, full URL, garbage).
- [ ] E2E: pick 6×6 easy, Start, a puzzle appears, and the URL is `#/p/<code>`; going back home shows ContinueCard; Continue restores the marks.
- [ ] E2E: Clear all data empties `bp:*` localStorage keys and ContinueCard disappears.
- [ ] Settings persist across reload (unit plus E2E).
