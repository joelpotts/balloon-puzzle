# Component catalogue (`apps/web/src`)

Keep this file in step with the code: **add or update an entry in the same PR** that adds or changes a shared component. The status column says whether the component exists yet. Entries marked "planned" come from the M9 stories. Shared helpers: `composables/useMotionReduced` (the Reduced motion setting plus the media query) and `styles/tokens.css`. Use the story's spec until the component exists, then copy the real props in here.

Last checked against the code: 2026-12-10 (BP-46 added `play/*`; BP-42: the first `Ui*` set exists; the dev-only gallery at `#/dev/components` shows each of them).

## UI basics: `src/components/ui/`

| Component | Status | Props / slots / events | Use for |
|---|---|---|---|
| `UiButton` | exists (BP-42) | `variant: 'default' \| 'primary' \| 'ink' \| 'highlight'`, `size: 44 \| 48 \| 52 \| 56` (default 48), `disabled`, `iconOnly`, `type: 'button' \| 'submit'`; slots `default`, `icon` (decorative, `aria-hidden`) | Every text button: actions, confirms, share, start. Hover lifts 1 px, press moves into the shadow, both off under reduced motion |
| `UiIconButton` | exists (BP-42) | `label` (required, becomes `aria-label`), `variant`, `disabled`; slot `default` (the icon). Wraps `UiButton` at 44 px, square | Icon-only controls: share, close, month arrows, top-bar icons |
| `UiChoiceGroup` | exists (BP-42) | generic over `string \| number`; `v-model`, `options: ChoiceOption[]` (`{ value, label, description?, disabled?, disabledReason? }`, type in `ui/choiceOption.ts`), `labelledBy` (id of the naming element), `columns?`, `selectedVariant: 'highlight' \| 'accent'`, `unavailableStyle: 'faded' \| 'striped'` (BP-51: striped hatch, dashed border, no fade for disabled options); scoped slot `option` (`{ option, selected }`) for previews | Any single choice: size, difficulty, theme, input mode, reduced motion, the Pop/Keep tool. `role="radiogroup"`; arrows, Home and End move and select, wrapping and skipping disabled options; one tab stop; a disabled option keeps `aria-disabled` and shows its reason |
| `UiSwitch` | exists (BP-42) | `v-model: boolean`, `label` (visible, names the switch), `description?`, `disabled` | On/off settings: grid lines, borders, sound, timer. `role="switch"`, shows "On" or "Off" as text |
| `UiChip` | exists (BP-42) | `variant: 'paper' \| 'highlight'`; slots `default`, `icon` | Static labels: "8×8 · Medium+", the streak, Help's in-page links (as `<a>` inside) |
| `UiCard` | exists (BP-42) | `variant: 'paper' \| 'accent' \| 'highlight'`, `as: 'section' \| 'div' \| 'aside' \| 'article'` (default `section`), `labelledBy?`; slots `default`, `heading` | Every boxed area: board frame, continue, first visit, failure, stats tiles, settings groups |
| `UiToast` | exists (BP-42) | `message`, `durationMs` (default 3000); emits `dismiss` when the time is up (the owner removes it); `role="status"`; `--toast-bottom` raises it above bottom controls | Short confirmations: "Copied!", "No mistakes so far". Don't also announce it with `useAnnouncer` unless the visible copy is `aria-hidden` |
| `UiSheet` | exists (BP-42) | `modal: boolean`, `labelledBy`, `variant: 'paper' \| 'highlight'`; emits `close` (Escape, or the dialog's cancel); slot `default` | The hint sheet (`modal` false: a region) and the win sheet (`modal`: built on `ModalDialog`, docked to the bottom, focus returns to the opener) |
| `ModalDialog` | exists (`components/ModalDialog.vue`); centred dialog style since BP-42 (ink 50 % scrim, paper card, 5 px shadow) | `labelledBy`; emits `close`; slot `default` | Centred confirms (reset, clear data), generating, keyboard help, share fallback. Native `<dialog>`, focus returns to the opener |

## Game components

| Component | Status | Notes |
|---|---|---|
| `board/BoardView` | exists; redesigned in BP-44 | The whole board on a `UiCard`: clue lanes (0.9 cell), play area, hint bands, grid lines, pieces, roving focus, stroke input. Props `board`, `marks`, `evaluation`, `highlight` (`BoardHighlight`: `{ lines, pieces: { target, involved } }`, from `highlightFromStep`), `mistakes`, `locked`, `touchTool`, `dragPaint`, `showGrid` (default true), `outlined` (default false). Cell size reads `--board-avail-h` (set by `.board-area` on the play screen, BP-46: `calc(100cqh - 3.125rem)`) |
| `board/PieceView` | exists; BP-44 moved the state overlays here | The single core piece. Props `piece`, `state`, `hint` (`'target' \| 'involved' \| null`), `mistake`, `outlined`, `locked`, `tabbable`, `touchTool`. Draws kept pin, removed outline and glyph, mistake hatch and ✕, hint rings and the focus ring; the theme's `PieceSkin` (`{ width, height, state, paletteIndex, outlined }`) draws only the body. **This is "the Balloon" in core code** |
| `board/ClueCell` | exists; redesigned in BP-44 | A small ink-bordered box: target over a `clueBadge` tag (`−N`, `✓`, `+N`, `!`). Exact is inverted (ink fill), under and kept-too-many are hatched; hint adds a double ring. Spoken `clueLabel` is unchanged. Reuse it for the Help legend. An outer size container (the grid track) holds an inner `.clue-box` with the border, target and tag, always stacked. Tracks under 32 px in either direction are compact: 1 px margin and border, 10 px target, 9 px tag. `BoardView` never lets a cell go under 24 px and keeps the lane at least `--lane-min` (20 px) |
| `board/ClueList` | exists; sits in the collapsed "All clues as text" `<details>` since BP-46 (BP-50 opens it on desktop) | Keyboard-navigable list of full clue labels |
| `TopBar` (was `AppHeader`) | exists (BP-43) | No props; reads the theme from `useTheme()`. Title link home (`aria-label` "{appTitle}, today's daily") with the theme logo; `nav` "Main": four 44 px icon links on phone, five text links from 768 px ("Today" is desktop only). `aria-current` comes from the route name (`home` only for "Today"). Links live in `components/topBarLinks.ts`. Links are `RouterLink`s styled locally (no link variant in `UiButton` yet) |
| `play/PlayControls` | exists (BP-46) | Replaces `Toolbar` and `ToolToggle`. Props `canUndo`, `canRedo`, `canReset`, `canAssist`, `showToolRow`; `v-model:tool` (`PieceAction`); emits `undo`, `redo`, `reset` (after the "Start over?" confirm), `check`, `hint`; exposes `askReset()`. A "Tap to" `UiChoiceGroup` (accent, icons, theme words) and five column `UiButton`s (icon above label) |
| `play/PlayHeader`, `play/PlayChips`, `play/StatusLine`, `play/AnalysisNote`, `play/PlayIcon` | exist (BP-46) | `PlayHeader`: label, `h1`, `role="timer"` pill (not live, label in words) and a share `UiIconButton`; emits `sharePuzzle`. `PlayChips`: size and difficulty chip (spoken text says "harder half") and the streak chip. `StatusLine`: `aria-hidden` copy of the latest announcement. `AnalysisNote`: dashed paper `UiCard`, `role="status"`. `PlayIcon`: line icons by name (clock, share, burst, pin, undo, redo, reset, check, hint); promote to a `UiIcon` basic when a third screen needs icons |
| `settings/ThemeChoice`, `settings/BoardPreview` | exist (BP-45) | `ThemeChoice`: `v-model` theme id, `labelledBy`; a 3-column `UiChoiceGroup` whose cards draw each theme's own `PieceSkin` (standing, kept, removed) with that theme's tokens. `BoardPreview`: props `showGrid`, `outlined`; the tutorial 4×4 with fixed marks, `locked`, `inert`, `aria-hidden` |
| `HintBanner` → `HintSheet` | exists; replaced in BP-47 | Four hint outcomes; text from `hints/hintSheetText.ts` |
| `WinDialog` → `WinSheet`, `SolvedBar` | exists; replaced in BP-48 | Solve time, counts, streak, week strip, share |
| `GeneratingOverlay` | exists; props `title` (default "Creating puzzle…") and `indicator` (`spinner` default, or `bar`: striped indeterminate bar, BP-51) | Modal with Cancel (a `UiButton`). On daily routes BP-49 uses an in-page state instead |
| `DailyUnavailable`, `FirstRunCard` | exist; redesigned in BP-49 | Daily failure (with reason) and first visit. `FirstRunCard` is a highlight `UiCard` since BP-46 |
| `stats/MonthCalendar` | exists; rebuilt as a list of links in BP-52 | Shape-coded day statuses |
| `newPuzzle/*` | exist; rebuilt in BP-51 | `ContinueCard` (`UiCard` + link styled as a primary button), `SizePicker` and `DifficultyPicker` (`UiChoiceGroup`s; unavailable tiers use `unavailableStyle="striped"` and a slot so the spoken name ends ", not available at this size"), `NewPuzzlePanel`, `ImportCodeField`. Icons come from `PlayIcon` (`arrow`, `screen`, `warning` added) |
| `help/*` | exist; rebuilt in BP-53 | `TutorialBoard` (`UiCard` with a segmented progress bar, the board at up to 60 px cells via `--cell-max`, per-input instructions, `UiButton`s), `RulesSection` (numbered rules plus the clue legend drawn with `ClueCell`), `KeyboardSection` (collapsed `<details>` with `ShortcutList`), `CreditsSection` (fixed text, PLAN §13.3), `AboutSection`. `HelpView` has the `UiChip` in-page links; `help/jumpToSection.ts` scrolls and focuses a section heading without changing the route |
| `UpdateBanner` | exists; restyled in BP-43 | A highlight `UiCard` with a "Reload" `UiButton`, above the top bar. Announces "New version available" through `useAnnouncer` |
| `ShortcutList`, `KeyboardHelp`, `ShareFallbackDialog`, `LiveRegion` | exist | `LiveRegion` is the one place that speaks announcements |
| Page container (`styles/global.css`, `.page-container`) | exists (BP-43) | Full width with 16 px sides on phone, centred to 1200 px with 32 px sides from 768 px; safe-area sides included. `App.vue` wraps the top bar and the page in it |

## Theme parts: `src/themes/<id>/`

| Part | Status | Notes |
|---|---|---|
| `PieceSkin` (`BalloonSkin`, `BubbleSkin`, plain `PieceSkin`) | exist; contract changes in BP-44 | Props `width`, `height`, `state`, `paletteIndex`, plus `outlined` from BP-44. The body only |
| `WinEffect` | exists (Balloons `WinConfetti`) | Decorative, `aria-hidden` |
| `logo` | exists (BP-43) | App mark in the top bar: `BalloonLogo`, `BubbleLogo`, `PlainLogo`. Inline SVG, colours from `--color-accent` and `--color-ink` |
| `illustrations.creating` | planned (BP-49) | Optional decorative art for the creating state |
