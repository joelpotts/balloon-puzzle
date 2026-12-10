# BP-43 · App shell and top bar

| Field | Value |
|---|---|
| Milestone | M9 (UI redesign) |
| Size | **S** |
| Model | **Haiku 5.5** |
| Depends on | BP-42 |
| Plan refs | PLAN §6.1 (routes), §6.2 (`AppHeader`), §6.9 (layout) |
| Design refs | **Top bar component** board (phone), **Desktop · today's daily** board (header); brief §2 |

## Goal
Replace `AppHeader` with the redesigned top bar, and set up the page container that every page uses.

## Spec

### Phone (under 768 px)
- **Left:** the app mark and the app title (`strings.appTitle`). It is one link to `#/`, with the accessible name "{appTitle}, today's daily". When home is the current page, a 4 px ink bar sits under the title and the link has `aria-current="page"`.
- **Right:** `nav aria-label="Main"` with four 44×44 icon links:
  - New puzzle (plus icon)
  - Stats (bar chart)
  - Help (question mark)
  - Settings (sliders)

  Each has an `aria-label`. The current one has `aria-current="page"` and the pressed look (highlight fill, no shadow).
- The app mark is a theme asset (`theme.logo`: an inline SVG component). Balloons uses the balloon from the design. Bubble wrap and Plain supply their own simple mark. No theme word is hard-coded in the core header.

### Desktop (768 px and up)
- The logo and title on the left. Text links on the right: **Today**, **New puzzle**, **Stats**, **Help** and **Settings**, each a 44 px tall control. The current page is pressed and highlighted.

### Page container
- Phone: the full-width ground, 16 px side padding, and `env(safe-area-inset-*)` respected at the top and bottom.
- Desktop: max width 1200 px, centred, 32 px side padding.
- `UpdateBanner`: restyled as a highlight-coloured card with a "Reload" `UiButton`. It sits above the top bar, and its announcement is unchanged. Check its contrast; it was a BP-36 known gap.

## Acceptance criteria
- [ ] Unit test: each route gives the right `aria-current`, and the icon links have accessible names.
- [ ] E2E: the navigation reaches all five pages at 390×844 and at 1280×820.
- [ ] Core components contain no theme words; lint stays green.
- [ ] Safe-area padding is applied (checked in the iPhone Playwright project).
- [ ] `pnpm lint && pnpm typecheck && pnpm test` and `pnpm --filter @game/web e2e` green.
