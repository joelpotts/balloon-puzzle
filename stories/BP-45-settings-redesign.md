# BP-45 · Settings page redesign and board display settings

| Field | Value |
|---|---|
| Milestone | M9 (UI redesign) |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-42, BP-43, BP-44 |
| Plan refs | PLAN §6.2 (`SettingsView`), §6.3 (`useSettingsStore`), §6.7 (persistence), §6.8 (themes) |
| Design refs | **Settings** board; **Foundations** → "Board display settings"; brief §9 |

## Goal
Rebuild Settings as designed, and add the two new board display settings.

## Spec

### 1. New settings (store and persistence)
| Setting | Type | Default |
|---|---|---|
| `showGrid` | boolean | `true` |
| `pieceOutlines` | boolean | `false` |

- Add both to `Settings` and `DEFAULT_SETTINGS`. Saved settings without them must load, with the defaults filled in, in the same way as `lastSize`/`lastTier` (the `StoredSettings` pattern). A corrupt value falls back to the default and never throws.
- `BoardView` gets them from the store on the play screen and in the tutorial.
- Update PLAN §6.3 (the settings fields) and §6.2 (the `SettingsView` contents).

### 2. Page layout (top to bottom)
1. Title "Settings" and the line "Changes save straight away."
2. **Theme:** a `UiChoiceGroup` of three cards. Each card shows a small preview of the theme's pieces (undecided, kept and removed, drawn with that theme's `PieceSkin`) and its name. Below the group: "Words change too: {piece}, {remove}, {keep}.", using the selected theme's strings.
3. **Board** card:
   - a `UiSwitch` "Grid lines" with the description "Show the lines between squares."
   - a `UiSwitch` "{Piece} borders" with the description "Draw a dark outline round every {piece}." (theme words)
   - a **live preview**: the tutorial 4×4 board, not interactive (`locked`, `aria-hidden`), using both settings and a few fixed marks
4. **"Tapping a {piece}"** (input mode): a `UiChoiceGroup` of two cards, each with a name and a description:
   - "Tool and long-press": "A tap uses the tool you picked. A long-press does the other action."
   - "Tap cycles": "Each tap goes: standing, {removed}, {kept}, then back."
5. **Reduce motion:** a three-way `UiChoiceGroup`: **Like device** / **On** / **Off**. The stored values (`system`/`on`/`off`) stay the same.
6. **Sound and timer** card: a "Sound" `UiSwitch` and a "Show timer" `UiSwitch`.
7. **Your data:** heading, the line "Everything stays on this device. Nothing is sent anywhere.", and a "Clear all data" button with a bin icon. It opens a confirm dialog:
   - title "Clear all data?"
   - text "This deletes your saved games, daily results, streaks and settings. It can't be undone. The app then starts fresh."
   - actions **Cancel** (default) and **Clear everything** (ink variant)

   Confirming does what it does today: `clearAll()` and reload.

### 3. Accessibility
- Every group has a visible heading that labels it (`aria-labelledby`). Switches say "On" or "Off" in text.
- The preview board is hidden from screen readers. The settings themselves are the accessible part.

### As built in BP-43 and BP-44 (read before starting)
- `BoardView` takes `showGrid` (default `true`) and `outlined` (default `false`) props. Read them from the new settings and pass them in wherever a board is shown, including the Settings preview. In Bubble wrap, `outlined` changes nothing: its pieces always have an ink border.
- The header is `components/TopBar.vue` (was `AppHeader`). Its links are `RouterLink`s that copy the button styles locally, because `UiButton`/`UiIconButton` can't render as links yet.

## Acceptance criteria
- [ ] `showGrid` and `pieceOutlines` persisted. Unit tests for old saved settings (missing keys) and corrupt values.
- [ ] Settings page matches the design order and wording, with theme words from `useTheme().strings`.
- [ ] The preview board updates as soon as either switch changes.
- [ ] The play board and the tutorial board follow both settings (E2E: turn grid lines off, open the daily, and the grid is gone).
- [ ] Every control can be used by keyboard, and the choice groups use arrow keys (E2E).
- [ ] The clear-data confirm works as before (existing tests updated).
- [ ] PLAN §6.2 and §6.3 updated.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` and `pnpm --filter @game/web e2e` green.
