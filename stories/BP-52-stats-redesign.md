# BP-52 · Stats page redesign

| Field | Value |
|---|---|
| Milestone | M9 (UI redesign) |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-42, BP-43 |
| Plan refs | PLAN §6.2 (`StatsView`), §7.3 (streak), §7.4 (schedule), §11 Q7 (archive) |
| Design refs | **Stats** board; brief §7 |

## Goal
Rebuild `#/stats` as designed: a streak hero, a calendar told apart by shape, and weekday averages next to the schedule.

## Spec
1. `h1` "Stats" and the line "Daily puzzles only."
2. **Current streak:** an accent-coloured card with the label "Current streak", a 52 px value "{n} day(s)", and the theme's streak illustration (decorative).
3. Two tiles in a `dl`: **Longest streak** ("{n} day(s)") and **Dailies solved**.
4. **Calendar** card:
   - Header: previous and next `UiIconButton`s, with the month `h2` between them (`aria-live="polite"`).
     - The buttons' accessible names describe the target month, e.g. "Previous month, November 2026".
     - When there is nowhere to go: "Previous month, none before {first month}" / "Next month, not yet".
     - The limits are as today.
   - Weekday letters, M to S (`aria-hidden`).
   - Days as an `ol` in a seven-column grid. Every day with a puzzle is a **link** to `#/daily/<date>` with a full label such as "Thursday 10 December: open, today".
   - Today has `aria-current="date"`. A day with no puzzle is plain muted text.
   - Status is told apart **by shape**:

     | Status | Look |
     |---|---|
     | solved on the day | circle filled with the accent |
     | solved later | paper circle, 4 px double ink ring |
     | missed | paper circle, dashed muted ring |
     | open today | highlight-coloured rounded square, 3 px ink border |
     | no puzzle | muted number only |

   - A legend (`ul aria-label="What the days mean"`) with the five swatches.
   - The note: "Tap a day to play it. Solving an old day doesn't add to your streak."
   - This replaces the `<table>` in `MonthCalendar.vue`. `buildMonthCalendar` stays the data source.
5. **Average time by weekday** card:
   - the `h2`, and the line "Each weekday has its own size and difficulty."
   - seven rows: the weekday, its schedule ("6×6 · Easy", "7×7 · Easy+", …, from `dailyParams` and `difficultyLabel` from BP-46), and the average time or "none"

## Acceptance criteria
- [ ] Layout matches the design at 390×844.
- [ ] Calendar day links carry full labels and `aria-current="date"` for today; month buttons have descriptive names (unit tests).
- [ ] Statuses differ in grayscale (screenshot with `grayscale(1)`).
- [ ] Weekday rows show the schedule for each day (unit test against `dailyParams`).
- [ ] Archive navigation E2E still passes.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` and `pnpm --filter @game/web e2e` green.
