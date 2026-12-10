# BP-42 · Redesign foundations: tokens, self-hosted font, base controls

| Field | Value |
|---|---|
| Milestone | M9 (UI redesign) |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | — (the web app as of BP-40) |
| Plan refs | PLAN §6.8 (theming, tokens), §6.9 (layout and accessibility), §6.11 (no third-party requests, CSP) |
| Design refs | "Balloons UI redesign" artifact → **Foundations** board; [docs/ui-redesign-brief.md](../docs/ui-redesign-brief.md) §11 |

## Goal
Lay down the visual foundations of the redesign: colour and shape tokens, a self-hosted typeface, and a small set of shared controls. Every later M9 story builds on them. This story moves no pages. It only adds the building blocks and switches the global styles over to them.

## Spec

### 1. Tokens (`src/styles/tokens.css`, imported by `global.css`)
Split them into **core** tokens, which never change by theme, and **theme** tokens, which `ThemeProvider` applies.

| Token | Value | Use |
|---|---|---|
| `--color-ground` | `#D7F3E3` (mint) | page background |
| `--color-ink` | `#141414` | text, outlines, hard shadows, the "exact" clue |
| `--color-paper` | `#FFFFFF` | cards, the board, controls |
| `--color-highlight` | `#FFD43B` | hints, the current page, warnings, selected options |
| `--color-highlight-soft` | `#FFE88F` | the second stripe of warning hatching |
| `--color-muted` | `#6B6B6B` | removed pieces, no-puzzle days |
| `--color-focus` | `#2B59FF` | keyboard focus ring **only** |
| `--color-accent` (theme) | Balloons `#FF4F8B` | main actions, pieces |
| `--border` | `2px solid var(--color-ink)` | |
| `--radius-control` / `--radius-card` | `10px` / `12px` (dialogs `14px`) | |
| `--shadow-control` / `--shadow-card` | `3px 3px 0 ink` / `4px 4px 0 ink` | hard offset shadows |
| `--hatch-warning` | `repeating-linear-gradient(135deg, highlight 0 4px, highlight-soft 4px 8px)` | under / kept-too-many clues |

- `--color-accent` comes from the theme. Balloons keeps pink. Bubble wrap and Plain choose their own, and each must pass the contrast checks below.
- Check contrast with the real values, and record the ratios in the PR:
  - ink on mint, ink on accent, ink on highlight, and muted on paper: each ≥ 4.5:1 for text
  - the focus ring against mint and paper: ≥ 3:1. Against the accent it cannot reach 3:1 while ink text on the accent and the accent as an outline on paper also pass (pink gives 1.7:1), so the ring keeps a 3 px offset and never touches the accent (PLAN §6.12). Each theme accent must give ink text ≥ 4.5:1 and, on paper, ≥ 3:1 (`accentContrast.test.ts`)

### 2. Typeface
- Use **Space Grotesk** (weights 400, 500, 600 and 700, or one variable font), **self-hosted** as `woff2` under `apps/web/public/fonts/`, loaded with `@font-face` and `font-display: swap`. Fall back to `system-ui`.
- **The design loads it from Google Fonts. Don't do that.** It breaks the no-third-party rule and the CSP (PLAN §6.11), and it would send player IPs to Google (GDPR). The CSP stays unchanged, because `default-src 'self'` already allows self-hosted fonts.
- Record the font's licence (SIL OFL 1.1) in `apps/web/public/fonts/LICENSES.md` and add it to `licenses.txt`, so Help → Credits → Open-source licences lists it.
- Use tabular figures (`font-variant-numeric: tabular-nums`) for every number that changes: timer, stats, clues.
- Type scale from the design: 52 (win title), 32 (page title), 22 (section), 17 (body and hint text, line height 1.45), and 13 bold uppercase with 0.08em tracking (labels).

### 3. Shared controls (`src/components/ui/`)
These are small presentational components with no game logic. Each comes with unit tests.

| Component | Behaviour |
|---|---|
| `UiButton` | Variants `default` (paper), `primary` (accent), `ink` (ink fill, white text, accent shadow), `highlight`. Sizes 44, 48, 52 and 56 px tall. States: rest; hover (lifts 1 px, bigger shadow); pressed (moves into its shadow); disabled (no shadow, 40 % opacity, `disabled` attribute); focus (3 px focus-colour outline, 3 px offset). Optional icon slot. |
| `UiIconButton` | Square 44×44 with a required `label` prop, which becomes the `aria-label`. |
| `UiChoiceGroup` | A single-choice group (`role="radiogroup"`) with real radio behaviour: arrow keys move and select, one tab stop, `aria-checked`. The selected option stays "pressed" (highlight or accent fill, no shadow). Options can be disabled, with a reason that is shown and spoken. It drives size, difficulty, theme, input mode, reduced motion and the tool choice. |
| `UiSwitch` | `role="switch"`, `aria-checked`, labelled by a visible label. It shows "On" or "Off" as text, so it doesn't rely on colour or position. |
| `UiChip` | A static pill label: paper or highlight background, with an optional icon. |
| `UiCard` | Paper, border, card radius and card shadow, with a heading slot. |
| `UiToast` | A short pill message (ink background, accent shadow) with `role="status"`. It disappears after a given time, and positions itself above the bottom controls. |
| `UiSheet` | A bottom sheet built on the existing `ModalDialog` behaviour (focus trap, Escape, focus returns to the opener) when it is modal, or a plain region when it isn't. The rounded top corners use the card style. |

- `ModalDialog` gets the centred dialog style from the design: 50 % ink scrim, a paper card, and a 5 px shadow.
- `prefers-reduced-motion` and the Reduced motion setting (System / On / Off) remove the hover and press movement. Add one shared `useMotionReduced` in `src/composables/` and remove the two copies in `themes/balloons` and `themes/bubblewrap`. This closes the BP-36 known gap.

### 4. Component gallery (dev only)
- Add a route `#/dev/components` that **only exists in development builds**: register it behind `import.meta.env.DEV`, so `vite build` drops it. It shows every `Ui*` basic in every variant, size and state (rest, disabled, selected, focus), plus the piece states of the active theme. Use a short theme switcher at the top.
- `run-app` can then check every component in one screenshot (`look.mjs /dev/components --grayscale --axe`).
- An E2E test or build check confirms that the production bundle has no `/dev/components` route.

### 5. Guard against hard-coded colours
- Add a unit test (`apps/web/src/styles/noHardCodedColours.test.ts`) that reads every `.vue` file under `src/` and fails on any hex colour, `rgb(`/`rgba(`/`hsl(` or named colour in `<style>` blocks or `style` attributes. Files under `src/themes/` are exempt, as is `src/styles/tokens.css`.
- Fix existing offenders by moving them to tokens. List any you leave out, with a reason, in an allowlist in the test.

### 6. Catalogue
- Fill in the real props of every `Ui*` component in `.claude/skills/ui-components/reference/catalogue.md`, and change their status from "planned" to "exists".

### 7. Global styles
- Use mint ground, ink text and the new font across the whole app. Keep a visible 3 px `:focus-visible` everywhere.
- **Don't** restyle pages in this story beyond what the global change does on its own. Pages move to the new controls in BP-43 onwards.

### 8. PLAN update
Add **PLAN §6.12 "Visual design"**: the token table, the font rule (self-hosted, OFL), the core-versus-theme token split, and a pointer to the design artifact. Fix any line in §6.8 or §6.9 that disagrees.

## Out of scope
- Dark scheme (still open, see the brief §12).
- Page layouts (BP-43 to BP-53).

## Acceptance criteria
- [x] `tokens.css` exists, with core and theme tokens; `ThemeProvider` sets `--color-accent` for all three themes.
- [x] Space Grotesk self-hosted; no request leaves the origin (checked in the E2E network log); CSP unchanged; licence recorded.
- [x] `UiButton`, `UiIconButton`, `UiChoiceGroup`, `UiSwitch`, `UiChip`, `UiCard`, `UiToast` and `UiSheet` have unit tests, including the `UiChoiceGroup` arrow-key and disabled behaviour.
- [x] One shared `useMotionReduced`, which reads the setting and the media query.
- [x] `#/dev/components` gallery in dev builds only; the production build doesn't contain it.
- [x] Hard-coded colour test in place and green.
- [x] `ui-components` catalogue updated with the real props.
- [x] Contrast ratios recorded in the PR.
- [x] PLAN §6.12 added.
- [x] `pnpm lint && pnpm typecheck && pnpm test` and `pnpm --filter @game/web e2e` green.
