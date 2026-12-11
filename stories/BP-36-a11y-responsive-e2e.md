# BP-36 · Accessibility audit, responsive polish, E2E completion

| Field | Value |
|---|---|
| Milestone | M8 |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-26 … BP-35, BP-40 (daily home page), BP-42 … BP-53 (M9 UI redesign: audit and screenshot the new design) |
| Plan refs | PLAN §6.9 (WCAG 2.2 AA, screen reader, layout), §8 (web E2E list), §12 (definition of done) |

## Goal
A release-readiness pass: audit accessibility, tune the layout for real devices, and make sure the full E2E suite from the plan exists and passes.

## Scope

### 1. Accessibility audit (target WCAG 2.2 AA)
- axe scans of the daily page (`#/`), New puzzle (`#/new`), Play (mid-game and won), Help, Stats and Settings: **0 serious or critical** issues.
- Lighthouse accessibility score ≥ 95 on the daily page and Play (record in the PR).
- **Manual screen-reader pass:**
  - VoiceOver + Safari (macOS and iOS)
  - TalkBack + Chrome (Android)
  - NVDA + Firefox (Windows) if available

  Script: open the daily, read the instructions, make 3 moves, use a hint, undo, win, share. Write the results to `docs/a11y-audit.md` (issue, severity, fix PR).
- Target size: interactive controls ≥ 24×24 CSS px (WCAG 2.5.8). Pieces are never under 24 px (PLAN §6.9), so no board exception is needed; inline links in running text are exempt.
- Zoom: 200 % browser zoom and 320 px reflow without loss of function.

### 2. Responsive polish
Test viewports 360×640, 390×844, 412×915, 768×1024, 1024×768 and 1440×900, in portrait and landscape:
- The board is centred. Cells are never under 24 px (PLAN §6.9, BP-46), so a 10×10 and a 12×12 scroll vertically a little at 360×640, and an 8×8 fits at 390×844. Nothing scrolls sideways at 320 px and up.
- Toolbar reachable with the thumb on mobile (bottom placement under 600 px width).
- Safe-area insets (`env(safe-area-inset-*)`) respected on iOS.
- Commit screenshot baselines for Play at 360×640 and 1440×900 for each theme (balloons, bubblewrap, plain).

### 3. E2E completeness (PLAN §8, web E2E list)
Verify that each exists, and add the missing ones:
- [x] solve the example by click → win
- [x] keyboard-only solve
- [x] reload restores state
- [x] daily with a mocked date, streak, share text snapshot
- [x] non-unique import banner
- [x] axe scans
- [x] tutorial completion
- [x] theme switch
- [x] drag-paint
- [x] generation cancel

### 4. Performance sanity
- Interaction to next paint after a move < 100 ms on a throttled (4× CPU) Chromium profile.
- Initial JS < 150 KB gzipped (themes are lazy).
- Record both in the PR.

## Known gaps from earlier stories
Written before the M9 redesign (BP-42 to BP-53). Most are fixed or renamed since; the current status of each is in `docs/a11y-audit.md` §3.2. Still open: the Continue card shows no difficulty (saves store no tier), touch drag on the board blocks scrolling (needs real devices), and the manual screen-reader passes.

## Acceptance criteria
- [ ] `docs/a11y-audit.md` committed, with all serious issues fixed, or ticketed with a justification.
- [ ] All E2E scenarios above present and green in CI across the three Playwright projects.
- [ ] Lighthouse, performance and bundle-size numbers recorded in the PR.
- [ ] PLAN §12 definition-of-done checklist reviewed, with the status of each item in the PR description.
