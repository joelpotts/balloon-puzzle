# BP-49 · Daily states: creating, couldn't be made, first visit, not started

| Field | Value |
|---|---|
| Milestone | M9 (UI redesign) |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-46 |
| Plan refs | PLAN §6.6 (worker, cancel), §7.1–7.3 (daily on the device, failure, first daily) |
| Design refs | **Daily: other states** board (four phone frames); brief §2.4, §3.1, §3.3 |

## Goal
Show each non-playing state of the daily as designed, inside the page rather than in a modal, and give the player a reason when generation fails.

## Spec

### 1. Header in every state
- The "Daily #{n}" label, the date `h1` and the size and difficulty chip show while loading and after a failure too. They come from `dailyParams(date)` and need no generation.
- The "not started" state is the exception: it has no date header.

### 2. Creating (shown after 150 ms, as today)
- In the board's place, a paper card the same size as the board, with `role="status"`. It contains:
  - a decorative theme illustration (`theme.CreatingIllustration`, an optional component; nothing is drawn if the theme has none)
  - the text "Making today's puzzle…", or "Making this puzzle…" for an archive date
  - an indeterminate striped progress bar (`aria-hidden`; it stops moving under reduced motion)
  - **Cancel**
- Below the card: "Big puzzles can take a few seconds on some phones."
- This replaces the modal `GeneratingOverlay` **on daily routes only**. New puzzle (BP-51) and the tutorial's first-puzzle action keep the modal.

### 3. Couldn't be made (`role="alert"` card)
- A decorative icon, plus the `h2` "Today's puzzle couldn't be made" (archive dates: "This puzzle couldn't be made").
- A body that depends on the **reason**. `useDailyPuzzle` must now keep it instead of dropping the error:

  | Reason | Body |
  |---|---|
  | `TIMEOUT` | "It took too long on this device. Trying again usually works." |
  | `CANCELLED` | "You stopped it before it was ready." |
  | other error | "Something went wrong while making it." |

- **Try again** (primary).
- **Play a random puzzle**, with the subtitle "{N}×{N} · {Tier}, your last choice" (from `settings.lastSize`/`lastTier`). Its progress, cancel and failure handling stay as today.

### 4. First visit (`FirstRunCard`)
- A highlight-coloured card above the board:
  - the label "New here?"
  - the `h2` "Learn the game in a minute"
  - **Start tutorial** (ink variant; links to `#/help#tutorial` and scrolls to the tutorial, see BP-53)
  - **Not now** (dismisses for good, as today)
- The playable board stays visible below it.

### 5. Not started yet
- A centred block with no board:
  - a decorative illustration
  - the `h1` "The first daily is on its way"
  - "Daily puzzles start on {weekday} {d} {month} {yyyy}. Your device's date is earlier than that."
  - **Play a random puzzle** (primary)

### As built in BP-46 (read before starting)
- `FirstRunCard` was restyled only; its content and behaviour are unchanged.
- The loading and failure states still use the old plain paragraphs and `h1`. The daily `h1` is now the short date ("Thu 10 Dec"); E2E tests match it with `DAILY_HEADING` in `e2e/support/dailyExpectations.ts`, which also accepts "Daily puzzle" while loading.

### As built in BP-51 and BP-53 (read before starting)
- `GeneratingOverlay` now takes optional `title` and `indicator` (`'spinner'` default, or `'bar'`, the striped indeterminate bar) props, and its Cancel is a `UiButton`. Reuse the bar's look for the in-page creating card rather than drawing a second one; New puzzle and the tutorial keep the modal.
- Help deep links work: `#/help#tutorial` scrolls to the tutorial and focuses its heading (`help/jumpToSection.ts`, reading `route.hash`). `FirstRunCard` still links to `/help` and an E2E asserts that `href`; change both to the tutorial deep link.
- Theme illustrations: BP-52 added a top-level optional `StreakIllustration` component to `Theme` in `themes/types.ts` (not an `illustrations` object). Add the creating art the same way (e.g. `CreatingIllustration`) rather than the `illustrations.creating` shape named above; themes without it draw nothing.
- `tierLabel` is exported from `daily/formatDaily.ts` (BP-51); use it for the "{N}×{N} · {Tier}, your last choice" subtitle.
- Icons: `PlayIcon`/`playIcons.ts` has `arrow`, `screen` and `warning`.

### As built in BP-49 (read before BP-47, BP-48, BP-50)
- New files under `components/daily/`: `DailyHeading`, `DailyCreating`, `DailyFailed`, `DailyNotStarted`, `PlayRandomButton`. `DailyUnavailable` is deleted. `GeneratingBar` (new, `components/`) is the striped bar, now used by `GeneratingOverlay` and `DailyCreating`.
- `useDailyPuzzle()` also returns `failure: Ref<'TIMEOUT' | 'CANCELLED' | 'ERROR' | null>` (type `DailyFailureReason`); it is set when the status is `unavailable` and cleared on retry.
- `PlayView` shows `DailyHeading` for every daily state except not started, then `DailyCreating`, `DailyFailed` or `DailyNotStarted`. The old "Loading the puzzle…" line and the first-run card on a non-playable screen are gone: the first-run card shows only above a playable board.
- The failure and not-started icons are `PlayIcon` `warning` and `screen`, not theme art. Only the creating card uses theme art (`CreatingIllustration`, Balloons `CreatingBalloons`).
- Retry button text is "Try again" (PLAN §7.3 updated). Focus moves to Try again when the failure card appears.
- `formatLongDate` ("Monday 7 December 2026") is in `daily/formatDaily.ts`.

## Acceptance criteria
- [ ] Each state matches its frame at 390×844 (E2E screenshots: mocked slow generation, a forced failure, the first visit, and a date before `DAILY_EPOCH`).
- [ ] `useDailyPuzzle` exposes the failure reason; unit tests for timeout, cancel and error.
- [ ] Creating state is in the page (no modal) on `#/` and `#/daily/:date`; Cancel leads to the cancelled failure text.
- [ ] Start tutorial lands on the tutorial section with focus on its heading.
- [ ] Announcements: creating is a polite status, failure is an alert (axe clean).
- [ ] `pnpm lint && pnpm typecheck && pnpm test` and `pnpm --filter @game/web e2e` green.
