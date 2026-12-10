# Component catalogue (`apps/web/src`)

Keep this file in step with the code: **add or update an entry in the same PR** that adds or changes a shared component. The status column says whether the component exists yet. Entries marked "planned" come from the M9 stories. Use the story's spec until the component exists, then copy the real props in here.

Last checked against the code: 2026-12-10 (BP-40 on `main`, before M9).

## UI basics: `src/components/ui/`

| Component | Status | Props / slots / events | Use for |
|---|---|---|---|
| `UiButton` | planned (BP-42) | `variant: 'default' \| 'primary' \| 'ink' \| 'highlight'`, `size: 44 \| 48 \| 52 \| 56`, `disabled`; slots `default`, `icon` | Every text button: actions, confirms, share, start |
| `UiIconButton` | planned (BP-42) | `label` (required, becomes `aria-label`), `variant`, `disabled`; slot `default` (the icon) | Icon-only 44×44 controls: share, close, month arrows, top-bar icons |
| `UiChoiceGroup` | planned (BP-42) | `v-model`, `options: { value, label, description?, disabled?, disabledReason? }[]`, `labelledBy`, `columns`; slot per option for previews | Any single choice: size, difficulty, theme, input mode, reduced motion, the Pop/Keep tool. Radio semantics with arrow keys |
| `UiSwitch` | planned (BP-42) | `v-model: boolean`, `label`, `description?` | On/off settings: grid lines, borders, sound, timer |
| `UiChip` | planned (BP-42) | `variant: 'paper' \| 'highlight'`; slots `default`, `icon` | Static labels: "8×8 · Medium+", the streak, Help's in-page links (as `<a>` inside) |
| `UiCard` | planned (BP-42) | `variant: 'paper' \| 'accent' \| 'highlight'`, `as` (element, default `section`), `labelledBy?`; slots `default`, `heading` | Every boxed area: board frame, continue, first visit, failure, stats tiles, settings groups |
| `UiToast` | planned (BP-42) | `message`, `durationMs`; emits `dismiss` | Short confirmations: "Copied!", "No mistakes so far" |
| `UiSheet` | planned (BP-42) | `modal: boolean`, `labelledBy`, `variant: 'paper' \| 'highlight'`; emits `close`; slot `default` | The hint sheet (non-modal) and the win sheet (modal) |
| `ModalDialog` | exists (`components/ModalDialog.vue`); restyled in BP-42 | `labelledBy`; emits `close`; slot `default` | Centred confirms (reset, clear data), generating, keyboard help, share fallback. Native `<dialog>`, focus returns to the opener |

## Game components

| Component | Status | Notes |
|---|---|---|
| `board/BoardView` | exists; redesigned in BP-44 | The whole board: clue lanes, pieces, roving focus, stroke input. Props `board`, `marks`, `evaluation`, `highlight`, `mistakes`, `locked`, `touchTool`, `dragPaint`; BP-44 adds `showGrid`, `outlined`, and `highlight` becomes `{ lines, target, involved }` |
| `board/PieceView` | exists; BP-44 moves the state overlays here | The single core piece. Draws kept, removed, mistake, hint and focus overlays; the theme's `PieceSkin` draws the body. **This is "the Balloon" in core code** |
| `board/ClueCell` | exists; redesigned in BP-44 | Target plus a `clueBadge` tag; spoken `clueLabel`. Reuse it for the Help legend |
| `board/ClueList` | exists; becomes "All clues as text" in BP-46/50 | Keyboard-navigable list of full clue labels |
| `AppHeader` → `TopBar` | exists; replaced in BP-43 | App mark (theme logo), title link home, main nav with `aria-current` |
| `Toolbar`, `ToolToggle` | exist; replaced in BP-46 | Become the play controls built from `UiChoiceGroup` and `UiButton` |
| `HintBanner` → `HintSheet` | exists; replaced in BP-47 | Four hint outcomes; text from `hints/hintSheetText.ts` |
| `WinDialog` → `WinSheet`, `SolvedBar` | exists; replaced in BP-48 | Solve time, counts, streak, week strip, share |
| `GeneratingOverlay` | exists | Modal "Creating puzzle…" with Cancel. On daily routes BP-49 uses an in-page state instead |
| `DailyUnavailable`, `FirstRunCard` | exist; redesigned in BP-49 | Daily failure (with reason) and first visit |
| `daily/DailyHeader` | exists; folded into the play header in BP-46 | Daily number, date, chips |
| `stats/MonthCalendar` | exists; rebuilt as a list of links in BP-52 | Shape-coded day statuses |
| `newPuzzle/*` | exist; rebuilt in BP-51 | `SizePicker` and `DifficultyPicker` become `UiChoiceGroup`s |
| `help/*` | exist; rebuilt in BP-53 | Tutorial board, rules, credits (fixed text, PLAN §13.3) |
| `ShortcutList`, `KeyboardHelp`, `ShareFallbackDialog`, `UpdateBanner`, `LiveRegion` | exist | `LiveRegion` is the one place that speaks announcements |

## Theme parts: `src/themes/<id>/`

| Part | Status | Notes |
|---|---|---|
| `PieceSkin` (`BalloonSkin`, `BubbleSkin`, plain `PieceSkin`) | exist; contract changes in BP-44 | Props `width`, `height`, `state`, `paletteIndex`, plus `outlined` from BP-44. The body only |
| `WinEffect` | exists (Balloons `WinConfetti`) | Decorative, `aria-hidden` |
| `logo` | planned (BP-43) | App mark in the top bar |
| `illustrations.creating` | planned (BP-49) | Optional decorative art for the creating state |
