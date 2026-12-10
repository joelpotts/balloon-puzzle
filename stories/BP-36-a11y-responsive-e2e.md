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
- Target size: interactive controls ≥ 24×24 CSS px (WCAG 2.5.8). Board pieces get an exception note where smaller at 12×12 on phones (the tool mode plus undo mitigates this; document it).
- Zoom: 200 % browser zoom and 320 px reflow without loss of function.

### 2. Responsive polish
Test viewports 360×640, 390×844, 412×915, 768×1024, 1024×768 and 1440×900, in portrait and landscape:
- The board is centred and fits without scroll on Play for N ≤ 10 on 360×640.
- Toolbar reachable with the thumb on mobile (bottom placement under 600 px width).
- Safe-area insets (`env(safe-area-inset-*)`) respected on iOS.
- Commit screenshot baselines for Play at 360×640 and 1440×900 with both themes.

### 3. E2E completeness (PLAN §8, web E2E list)
Verify that each exists, and add the missing ones:
- [ ] solve the example by click → win
- [ ] keyboard-only solve
- [ ] reload restores state
- [ ] daily with a mocked date, streak, share text snapshot
- [ ] non-unique import banner
- [ ] axe scans
- [ ] tutorial completion
- [ ] theme switch
- [ ] drag-paint
- [ ] generation cancel

### 4. Performance sanity
- Interaction to next paint after a move < 100 ms on a throttled (4× CPU) Chromium profile.
- Initial JS < 150 KB gzipped (themes are lazy).
- Record both in the PR.

## Known gaps from earlier stories (BP-28, BP-29)
- The Reduced motion setting (System / On / Off) is saved but nothing reads it yet: make the pop animation and any transitions follow it (System = `prefers-reduced-motion`).
- At 360×640 the toolbar wraps and the Hint button sits below the fold; check the mobile layout of the play view.
- ContinueCard can't show difficulty because saves don't store the tier.
- BP-35: a touch drag that starts on a piece blocks page scrolling from that piece (`preventDefault` on `touchmove`); scrolling from elsewhere works. Only synthetic touch events were tested: check on a real iPhone and Android phone.
- BP-34: the Help page wasn't checked in dark mode or with reduced motion; on phones the shortcut list pushes "Try it" down. The first-run card stays until dismissed.
- BP-33: `useMotionReduced` is duplicated in `themes/balloons` and `themes/bubblewrap` (move it to a shared theme folder). The under-clue wording "too many popped/pressed" reads oddly in both themes.

- BP-30: check the Stats calendar (links with hidden text per day state), `DailyUnavailable` (`role="alert"`) and the loading message (`role="status"`). BP-40 replaced the Home DailyCard with `DailyHeader` above the board and `DailyUnavailable` now has Retry and `role="alert"`: check the loading message (`role="status"`), the generating overlay on a slow phone, the first-run card above the daily and the new header nav (Daily, New puzzle).

- BP-31: audit "Share result" / "Share puzzle" (win dialog and toolbar), `ShareFallbackDialog` (read-only textarea, opens on top of the win dialog) and the "Copied!" status (visible note under the toolbar, plus a `role="status"` inside the win dialog because the page behind a modal is inert). The toolbar has no overflow menu yet.
- BP-37: `UpdateBanner.vue` only appears when a new service worker is waiting, so axe has never seen it: check its contrast (white on accent) and announcement.

## Acceptance criteria
- [ ] `docs/a11y-audit.md` committed, with all serious issues fixed, or ticketed with a justification.
- [ ] All E2E scenarios above present and green in CI across the three Playwright projects.
- [ ] Lighthouse, performance and bundle-size numbers recorded in the PR.
- [ ] PLAN §12 definition-of-done checklist reviewed, with the status of each item in the PR description.
