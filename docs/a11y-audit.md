# Accessibility, responsive and performance audit (BP-36)

Audit date: 2026-12-11. Target: WCAG 2.2 AA (PLAN §6.9). Build under test: branch `bp-36-a11y-audit`.

Everything below marked "run" was measured in headless Chromium (Playwright 1.65) against the dev
server or `vite preview`, with `@axe-core/playwright` using the tags `wcag2a`, `wcag2aa`,
`wcag21a`, `wcag21aa` and `wcag22aa`. Chromium covers WebKit and Chromium engines for the
committed E2E checks (three Playwright projects), but **no real device, screen reader or other
browser was used for the manual passes** (see "Manual screen-reader passes").

## 1. Automated results

### 1.1 axe (0 violations of any impact on every page and state below)

Each row was scanned in all three themes (balloons, plain, bubblewrap) at 1280×820 on 2026-12-11.

| Page or state | Result |
|---|---|
| Daily `#/` (first run card, and the normal daily) | 0 |
| New puzzle `#/new` | 0 |
| Play, mid-game (two pieces removed) | 0 |
| Play, won (win sheet open) | 0 |
| Play, solved bar (win sheet closed) | 0 |
| Play, hint open | 0 |
| Play, Clue progress off | 0 (balloons) |
| Help | 0 |
| Stats | 0 |
| Settings | 0 |
| Update banner | 0 (found a `region` issue first, fixed, see 3.2) |

The scans run again in CI: `e2e/a11y.spec.ts` (New puzzle, win sheet, hint), `daily.spec.ts`
(daily, stats), `help.spec.ts`, `settings.spec.ts`, `keyboard.spec.ts` (play), `clueProgress.spec.ts`,
`dailyStates.spec.ts` (creating, failed, not started, first visit), `installReminder.spec.ts`,
`theme.spec.ts` and `pwa.spec.ts` (update banner).

### 1.2 Lighthouse (run, 12.8.2 from the local npx cache, desktop-chromium, `vite preview`)

| Page | Accessibility | Best practices | Performance |
|---|---|---|---|
| `#/` | 100 | 100 | 98 |
| `#/p/AQUFEBEAGACANCFCNDIt` | 100 | 100 | 98 |

Target was accessibility ≥ 95. Lighthouse was not added to `package.json`; it ran from an already
cached copy and nothing was installed.

### 1.3 Target size (WCAG 2.5.8, 24×24 CSS px)

Measured on all six pages at 360×640 and on the pieces of the example board. `e2e/a11y.spec.ts`
now fails if any `a[href]`, `button`, `input`, `select`, `textarea`, `role=switch` or `role=radio`
is under 24×24.

- **No control is under 24×24** except the exceptions below.
- **Exception, inline links:** the two credit links on Help (`nikoli.co.jp`, `puzzledpint.org`) are
  19 px tall because they sit inside a sentence. WCAG 2.5.8 exempts links in running text.
- **Board pieces:** PLAN §6.9 (decision BP-46) keeps every cell at 24 px or more on every board
  size, so a piece is never under 24×24 either. The story expected a documented exception for
  12×12 on phones. That exception is **not needed**: a 12×12 at 360 px gets cells of 24.2 px and the
  page scrolls vertically instead. The tool toggle and long-press still reduce the need for
  precise taps on 24 px cells.
- Clue cells are plain text when Clue progress is on. With it off they are toggle buttons in one
  roving tab stop; they are at least cell-sized.

### 1.4 Reflow and zoom (WCAG 1.4.10, 1.4.4)

Run on six routes at 320×568, 360×640, 390×844, 412×915, 640×400 (200 % zoom of 1280×800),
640×360, 768×1024, 844×390, 915×412, 1024×768 and 1440×900:

- **Found and fixed:** Help scrolled sideways at 360 px and narrower (378 px wide at 360, 356 at
  320) because the grid column grew to the tutorial board's width, and the tutorial board was sized
  for the page and not for the card it sits in. New puzzle scrolled sideways at 320 px (350 px
  wide) for the same grid reason. Fixed by `minmax(0, 1fr)` columns on both views and a
  card-aware `--board-avail-w` for the tutorial board. Tests: `e2e/a11y.spec.ts` "does not scroll
  sideways at 320 px wide" for every route, in all three projects.
- After the fix no route scrolls sideways at any of the sizes above.
- Vertical scrolling is expected on Help, Stats, Settings and, on small or landscape phones, on the
  daily and Play (24 px cell floor, PLAN §6.9).

### 1.5 Keyboard (run, Tab through each page at 1280×820)

Daily, Play, Settings, Help, New puzzle and Stats: no keyboard trap, every stop has a visible
outline, order follows the visual order (top bar, page content, board as one stop, tool, actions,
shortcuts link). Play-by-keyboard, dialogs (Escape, focus return) and the focus ring (3 px, 3:1)
are covered by `keyboard.spec.ts`, `hints.spec.ts`, `help.spec.ts` and `settings.spec.ts`.

### 1.6 Reduced motion

- Pieces, buttons, switches, choice groups, top bar, win confetti and Help scrolling already used
  the shared `useMotionReduced` (setting System / On / Off). The duplicate in the themes is gone.
- **Found and fixed:** the generating spinner, the generating bar and the "creating" balloons
  followed only the operating-system preference, never the app setting. `useMotionAttribute`
  now sets `data-motion` (`reduced` / `full` / `system`) on the root, and `global.css` stops
  endless loops for "on", for "system" with an OS preference, and lets "off" override the OS.
  Tests: `useMotionAttribute.test.ts` and `e2e/a11y.spec.ts` "Reduce motion setting".

### 1.7 Performance (run)

| Measure | Result | Target |
|---|---|---|
| Initial JS, gzipped (`index-*.js`) | 89.5 kB | < 150 kB |
| Themes (lazy), gzipped | balloons 2.7 kB, bubblewrap 1.1 kB, plain 0.9 kB | lazy |
| CSS, gzipped | 8.4 kB | none |
| Worker, raw (lazy) | 30.8 kB | none |
| Slowest event duration after a move, 4× CPU throttle, Chromium | 64 ms (bubblewrap, 360×640 touch); 56 ms on desktop | < 100 ms |

The event duration was measured with `PerformanceObserver` (`type: 'event'`, `interactionId`),
six moves per theme and size, using the Chrome DevTools `Emulation.setCPUThrottlingRate` at 4.
It has 8 ms granularity and is the same measure as INP for a single interaction. This was run once
and is not a committed test, because it is timing sensitive.

## 2. Manual screen-reader passes: NOT YET RUN, needs a person

Nothing in this section has been run. The accessibility trees (roles and names) of every page were
read from Playwright's `ariaSnapshot` and are consistent with the labels PLAN §6.9 requires, but a
tree is not what a screen reader says.

Script (the same on every device): open the daily; read the instructions (Help, "Rules" and
"Keyboard"); make 3 moves; use a hint; undo; win; share.

Fill in the result as `OK`, or as an issue with a severity (blocker, serious, minor) and the fix PR.

| Check | VoiceOver + Safari (macOS) | VoiceOver + Safari (iOS) | TalkBack + Chrome (Android) | NVDA + Firefox (Windows) |
|---|---|---|---|---|
| Date, tester, versions | | | | |
| Daily page: heading and "today's daily" are announced; board is announced as a "puzzle board" with instructions | | | | |
| Reading the instructions (Help rules and shortcuts) | | | | |
| Move 1: piece label ("…, 2 wide by 1 tall, rows…, undecided") and the announcement after the move | | | | |
| Move 2: clue status is announced ("Row 1: satisfied"…) | | | | |
| Move 3: same, and swipe/arrow navigation between pieces works | | | | |
| Hint: opens and is announced; "Show me", "Pop it for me" reachable; focus returns on close | | | | |
| Undo: announced, and the piece label updates | | | | |
| Win: announced, focus moves to the win sheet heading | | | | |
| Share: "Copied!" is announced inside the win sheet; fallback dialog if the clipboard is blocked | | | | |
| Clue progress off: clues are announced as toggle buttons ("pressed" state) | | | | |
| Extra: touch drag-painting does not break page scrolling (iOS and Android) | | | | |

Status: **NOT YET RUN**.

## 3. Findings and fixes

### 3.1 Fixed in this story

| # | Issue | Severity | Fix |
|---|---|---|---|
| 1 | Help page scrolled sideways at ≤ 360 px (tutorial board wider than its card) | Serious (WCAG 1.4.10) | `minmax(0, 1fr)` column, tutorial board sized for the card; E2E "does not scroll sideways at 320 px wide" |
| 2 | New puzzle scrolled sideways at 320 px | Serious (1.4.10) | same grid fix |
| 3 | Reduce motion "On" ignored by spinners, the generating bar and the creating balloons | Moderate (2.3.3 intent, setting did not work) | `useMotionAttribute` plus `global.css`; unit and E2E tests |
| 4 | Update banner outside any landmark (axe `region`, moderate) | Minor | now an `aside` named "App update"; E2E scans it and checks the announcement |

### 3.2 Known gaps from the story: status

| Gap from the story | Status |
|---|---|
| Reduced motion setting not read | Fixed by BP-42 to BP-53 for pieces and controls; the rest fixed here (finding 3) |
| 360×640 toolbar wraps and Hint is below the fold | Already fixed (BP-46): header, chips, board and controls share one screen; E2E in `board.spec.ts` |
| ContinueCard can't show difficulty | **Still open**, ticketed (section 4, T1) |
| Touch drag on a piece blocks page scrolling (BP-35) | **Still open**, needs a real device, ticketed (T2) |
| Help in dark mode / reduced motion; Help "Try it" pushed down by shortcuts | The app has no dark mode (nothing to check). The shortcut list is now a collapsed "Keyboard shortcuts" disclosure under the tutorial, and the tutorial is above the fold on a phone (`help.spec.ts`). Reduced motion is covered by finding 3 |
| `useMotionReduced` duplicated in the themes | Already fixed: one shared composable |
| Under-clue wording "too many popped/pressed" | Already replaced: clue labels now read "N squares too many still stand" and so on |
| Stats calendar, `DailyUnavailable` alert, loading status | Scanned by axe (stats, `dailyStates.spec.ts`: `DailyCreating` is `role=status`, `DailyFailed` is `role=alert` with Try again) |
| Share: toast, fallback dialog, "Copied!" status | Covered by `daily.spec.ts` and `play.spec.ts` (status inside the win sheet); axe on the win sheet is clean. Screen reader behaviour is in the manual pass |
| BP-37 update banner never scanned | Scanned and fixed (finding 4). Contrast passes (ink on highlight, no white on accent) |

## 4. Open issues, ticketed

| Id | Issue | Why not fixed here |
|---|---|---|
| T1 | Continue card shows size and time but not difficulty | Saves do not store the tier. Needs a save-format addition (`bp:v1:game:*`) and a migration decision, which is not a polish item. Low severity |
| T2 | Touch drag that starts on the board blocks scrolling from that spot (`touch-action: none` while painting) | Only synthetic touch events can be tested. Needs a person with a real iPhone and Android phone. Scrolling from outside the board works |
| T3 | Manual VoiceOver, TalkBack and NVDA passes (section 2) | Needs a person and devices |
| T4 | Q20 legal check of the Tilepaint/Nikoli credit (PLAN §12) | A product decision, not code |
| T5 | At 360×640 a 10×10 and 12×12 board scroll vertically a little | Deliberate (BP-46, 24 px cell floor, WCAG 2.5.8). The story's "fits for N ≤ 10" is superseded by PLAN §6.9 |

## 5. Responsive check

Viewports: 360×640, 390×844, 412×915, 768×1024, 1024×768 and 1440×900, plus the landscape
versions of the phone sizes, 320×568 and a 200 % zoom equivalent. Routes: daily, New puzzle, Play,
Help, Stats and Settings. With the fix in finding 1 and 2 no route scrolls sideways and nothing is
unreachable. The play screen fits without scrolling at 390×844 and larger in portrait. In
landscape phones (height ≤ 412) the page scrolls vertically, as designed. Safe-area insets are
applied to the top bar (top and sides), the page bottom, the hint sheet and the toast, and the
viewport meta has `viewport-fit=cover` (`topBar.spec.ts` checks the declarations).

Screenshot baselines for Play at 360×640 and 1440×900 are committed for balloons (BP-44),
plain and bubblewrap (this story) in `apps/web/e2e/__screenshots__/board.spec.ts/`, drawn by the
desktop-chromium project only.

## 6. E2E scenarios (story §3)

| Scenario | Where | Status |
|---|---|---|
| Solve the example by click, see the win | `play.spec.ts` | existed |
| Keyboard-only solve | `keyboard.spec.ts` | existed |
| Reload restores state | `play.spec.ts` | existed |
| Daily with a mocked date, streak, share text | `daily.spec.ts` (clock, streak, share text matched against a pattern) | existed |
| Non-unique import banner | `worker.spec.ts` | existed |
| axe scans | many specs, plus `a11y.spec.ts` (New puzzle, win sheet, hint) and `pwa.spec.ts` (update banner) | existed, extended |
| Tutorial completion | `help.spec.ts` | existed |
| Theme switch | `bubblewrap.spec.ts` (choose it in Settings), `theme.spec.ts` | existed |
| Drag-paint | `drag.spec.ts` | existed |
| Generation cancel | `worker.spec.ts`, `dailyStates.spec.ts` | existed |
| Reflow at 320 px, target size at 360 px, Reduce motion setting | `a11y.spec.ts` | added |
