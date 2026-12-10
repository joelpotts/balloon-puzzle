# BP-44 · Board redesign: clues, piece states, hint and display options

| Field | Value |
|---|---|
| Milestone | M9 (UI redesign) |
| Size | **L** |
| Model | **Sonnet 5.5** |
| Depends on | BP-42 |
| Plan refs | PLAN §6.5 (clue display), §6.8 (theming, `PieceSkin`), §6.9 (accessibility, cell size), §3.9 (hints) |
| Design refs | **Board component** and **Foundations** boards (piece states, clue status, board display settings); brief §5.1–5.2 |

## Goal
Redraw the board as the design shows it, for all three themes, without changing what the board does. Input, keyboard, drag-paint and screen-reader labels all stay as they are.

## Spec

### 1. Frame and layout
- The board sits on a paper card (`UiCard`, 8 px padding on phones, 14 px on desktop).
- The clue lane is about 0.9× the cell size: clues for rows on the left, for columns on top.
- The play area has a 2 px ink edge.
- Cell size: `min(available width / (N + lane), available height / (N + lane), 58px)`. The play screen (BP-46) passes the available height in. On a 360×640 phone, a 10×10 must fit with the controls below it and no scrolling.

### 2. Clue cells
Each clue is a small rounded box with a 2 px ink border, showing the target and below it a short tag.

| Status | Look (design) | Tag |
|---|---|---|
| over | paper | `−2` |
| exact | **inverted**: ink fill, white text | `✓` |
| under | warning hatch | `+1` (was `⚠ +1`) |
| kept too many | warning hatch | `!` (was `⚠`) |
| part of hint | extra 3 px highlight + 2 px ink double ring | unchanged |

- The `clueBadge` text changes as shown. **Update PLAN §6.5** (the "Visual" column) in this PR, because PLAN wins.
- The spoken clue labels (`clueLabel`) **don't change**: the tests check them.
- The Help legend reuses `clueBadge`, so it updates by itself.

### 3. Hint highlighting on the board
- A hinted row or column gets a diagonal highlight **band** across the whole line, drawn under the pieces.
- Pieces split into two kinds:
  - **This one** (the step's `decisions`): a thick ink ring inside a highlight ring.
  - **Involved** (the other standing pieces in the step's lines): a dotted ink outline.

  The current `highlight.pieces` becomes `{ target: number[], involved: number[] }`, so `BoardView`'s `highlight` is `{ lines, pieces: { target, involved } }`. Work it out in `useHints` (and `useTutorial`) from `step.decisions` and `step.lines`. Piece labels say "part of the hint" for both kinds, as now.
- The revealed mistake (from "Show me") is drawn only as a mistake (see below), not as a hint target.

### 4. Piece states (theme contract)
Move the **state overlays** into the core `PieceView`, so every theme shows the states in the same way. The theme's `PieceSkin` draws only the body.

| State | Core overlay | Theme skin |
|---|---|---|
| undecided | — | body (Balloons: rounded pill with a shine) |
| kept | pin badge in the top-right corner (ink circle, white pin) | body with a striped fill and a 3 px ink border |
| removed | dashed muted outline plus a "burst" glyph | none; the remove animation then fades away |
| mistake | dark diagonal hatch over the piece, plus an ✕ badge in the top-left corner | unchanged |
| keyboard focus | 3 px `--color-focus` ring outside the piece | — |

- `PieceSkinProps` changes:
  - it drops `mistake`, `highlighted` and `focused`
  - it keeps `width`, `height`, `state` and `paletteIndex`
  - it adds `outlined: boolean`

  Update `themes/types.ts`, all three skins and their tests.
- Bubble wrap: a round light-blue bubble with an ink border. Plain: a grey square with a 3 px radius. Both are in the Settings theme previews of the design. Each skin's kept and undecided states must still differ in grayscale.
- Every state must read in **grayscale**. Add a test that renders each state with the CSS filter `grayscale(1)` and compares screenshots (Playwright).

### 5. Display options (props, read from settings in BP-45)
- `showGrid` (default `true`): faint grid lines across the play area.
- `outlined` (default `false`): a 2 px ink border on every standing piece.

`BoardView` takes both as props. Until BP-45 adds the settings, the play screen passes the defaults.

### 6. Unchanged (regression-tested)
- Pointer, touch, long-press, drag-paint and cycle input.
- The roving tabindex and keyboard map.
- `role="application"` and the board instructions.
- Piece and clue `aria-label`s, and locked behaviour.
- The remove animation and reduced motion.

### As built in BP-42 (read before starting)
- Piece skins still read the legacy `--accent` for outlines. Decide whether to move them to `--color-accent`. An accent outline must stay ≥ 3:1 on paper (Balloons 3.11, Bubble wrap 3.21, Plain 3.69). `--board-bg` is now `var(--color-paper)` in all three themes.
- Use the shared `src/composables/useMotionReduced.ts`. The per-theme copies are gone.

### As built in BP-44 (read before later stories)
- **Highlight:** `components/board/boardHighlight.ts` exports `BoardHighlight`, `NO_HIGHLIGHT` and `highlightFromStep(board, marks, step)`. `involved` is every piece in the step's lines that is not removed and not a target, so a piece the player has just decided in the open step becomes "involved" (its label still ends "part of the hint").
- **Overlays and theme contract:** `PieceView` takes `hint: 'target' | 'involved' | null`, `mistake`, `outlined`. Skins fill their parent inset by `--piece-inset` (3 px) and use the theme token `--piece-radius` (`999px` Balloons and Bubble wrap, `3px` Plain). The skin `width` and `height` props are still passed but no skin needs them.
- **Fill colour:** Balloons and Plain fill the body with `--color-accent` (as the design shows) and no longer use the palette; Bubble wrap keeps its own light blue. `Theme.palette` is still in the interface, but nothing reads it for looks (follow-up).
- **Accent outline decision:** the board no longer reads the legacy `--accent` and draws no accent outline. Accent is used only as a fill (3.11:1, 3.21:1 and 3.69:1 on paper); outlines and rings are ink, highlight and `--color-focus`. `--piece-stroke`, `--clue-ok` and `--clue-bad` were removed from the themes. `--accent` stays for the other pages.
- **Sizing:** the board reads `--board-avail-h` (default `100dvh - var(--chrome-h)`). BP-46 sets it on an ancestor to the height the controls leave. The card's padding is `--board-pad`.
- **Display options:** `showGrid` (default true) and `outlined` (default false) are props of `BoardView`; BP-45 reads them from settings. Bubble wrap always has an ink border, so `outlined` changes nothing there.
- **Tutorial:** its prompt says "the highlighted pieces", which now means the pieces with the thick ring (the dotted ones are only involved). Screen readers hear "part of the hint" for both, so BP-53 should reword the tutorial prompt.
- **E2E:** `help.spec.ts` picks the pieces to act on with the thick ring (`.piece-ring--target`) instead of the label.

## Acceptance criteria
- [ ] Clue cells render the five looks. `clueBadge` gives `+N` and `!`, its unit tests are updated, and PLAN §6.5 is updated.
- [ ] Hint bands, target and involved rings drawn from `{ target, involved }`. Unit tests for working them out from a step.
- [ ] Core overlays for kept, removed, mistake and focus; the new `PieceSkinProps` in all three themes. Theme seam: no theme words or assets outside `src/themes/`.
- [ ] `showGrid` and `outlined` props work (component test).
- [ ] Grayscale screenshot check of all states for each theme.
- [ ] Every existing BoardView, keyboard, drag-paint and a11y test still passes, unchanged except for badge text and the skin props.
- [ ] A 10×10 board plus a 260 px control area fits 360×640 (E2E layout check, using a fixed control height until BP-46).
- [ ] `pnpm lint && pnpm typecheck && pnpm test` and `pnpm --filter @game/web e2e` green.
