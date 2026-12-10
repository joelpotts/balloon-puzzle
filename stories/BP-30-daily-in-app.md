# BP-30 · Daily puzzle in app: load, results, streaks, stats

| Field | Value |
|---|---|
| Milestone | M7 |
| Size | **L** |
| Model | **Sonnet 5.5** (many date edge cases; escalate to Opus 5.5 if the streak logic gets messy) |
| Depends on | BP-22, BP-28 |
| Plan refs | PLAN §7.2 (files, manifest), §7.3 (local date, rollover, streak rules, missing file), §7.4 (schedule), §6.7 (`bp:v1:daily`), §11 Q6/Q7 |

## Goal
Players get one shared puzzle a day from the static files, with results, streaks and a stats screen tracked locally.

## Spec

### Local date (`src/daily/localDate.ts`)
- `todayLocal(): string` returns `YYYY-MM-DD` from `getFullYear/getMonth/getDate`. **Never** use `toISOString()`, which is UTC.
- `// OPEN-QUESTION Q6`: local date is the default.
- Re-evaluate "today" on `visibilitychange` (visible) and every 60 s while visible, so that an overnight tab rolls over. Expose this as a reactive `useToday()`.
- Date maths (`addDays`, `weekdayOf`, `dailyNumber`) uses the engine helpers (BP-17).

### Loading (`src/daily/dailyRepository.ts`)
- `fetchManifest()`: `/daily/manifest.json` (`cache: 'no-cache'`).
- `fetchDaily(date)`: `/daily/YYYY/YYYY-MM-DD.json` (default caching; the files are immutable). Run it through engine `parsePuzzleFile`, and check that `meta.daily.date === date`. On any failure, return a typed error.
- **Missing or failed:** PlayView shows "Today's puzzle isn't available yet" plus a "Play a random puzzle" button. **Never generate dailies in the browser.**

### Routes
- `#/daily` resolves to today.
- `#/daily/:date` is allowed for dates in `[manifest.first, today]` (the archive, Q7 default). Future dates and malformed dates redirect to `#/daily`.
- `puzzleKey = 'daily-' + date`. The solution comes from the file, so there's no worker analysis.

### Results (`useDailyStore`, persisted in `bp:v1:daily`)
- Data: `{ [date]: { solved: boolean, timeMs, hintsUsed, checksUsed, completedOnDay: boolean, number } }`.
- On the win of a daily: record the result. `completedOnDay = (todayLocal() at completion === date)`. Never overwrite an existing solved result with a worse one; first completion wins.
- **Current streak:** count back from today over consecutive dates with `completedOnDay === true`. If today isn't solved yet, start counting from yesterday, so an unsolved today doesn't break the streak until the day is over.
- **Max streak:** the longest such run ever.
- Archive solves (`completedOnDay = false`) are recorded and shown, but never count towards a streak.

### UI
- **`DailyCard`** (Home):
  - date (formatted with `Intl.DateTimeFormat` in the app, e.g. "Wed 9 Dec")
  - `#number`
  - difficulty and size from `dailyParams`
  - status: Play / Continue / Solved ✓ with time
  - current streak 🔥n (glyph from theme strings)
- **`StatsView`:**
  - current and max streak
  - number solved
  - average time per weekday (Mon–Sun table)
  - a month calendar marking solved-on-day, solved-later and missed days; previous/next month navigation
  - links into archive dates

## Existing code (as built in BP-17 and BP-27)
- A daily load leaves `game.analysis.status` at `idle`: set `game.solution` from the daily file's `solution` so Check and Hint work.
- Engine date helpers (`addDays`, `weekdayOf`, `dailyNumber`, `isIsoDate`) are available; "today" still comes from the browser's local date (CLAUDE.md).

## Existing code (as built in BP-28 and BP-29)
- Home has a `DailyCard` placeholder (`src/components/home/DailyCard.vue`, "Daily puzzle coming soon") to replace.
- Check and Hint enable only when `game.solution !== null`; the daily route must set it from the file. `hintsUsed`, `checksUsed` and the timer's `elapsedMs` are real now and saved with the game, so results and streaks can read them.
- `ContinueCard` skips daily games (`src/newPuzzle/continueGame.ts`).

## Existing code (as built in BP-22)
- Daily files: `apps/web/public/daily/YYYY/YYYY-MM-DD.json` with `meta.daily = { date, number, weekday }`, plus `manifest.json` `{ first, last, files, generatorVersions }`. **No real files exist yet** (OPEN-QUESTION Q9: `DAILY_EPOCH` is a placeholder; run `pnpm daily:build` only once it is decided). Test against the week of fixtures in `packages/cli/test/fixtures/daily/` (2027-01-01 to 2027-01-07), served in E2E.

## Acceptance criteria
- [ ] Unit tests for streak logic:
  - empty history
  - today solved
  - today unsolved but yesterday solved (streak continues)
  - a gap breaks it
  - archive solves don't count
  - **month, year and leap-day boundaries**
  - a **DST change week** (Europe/Amsterdam): run with `TZ=Europe/Amsterdam` in a dedicated Vitest project
- [ ] `todayLocal` tests with mocked `Date` at 23:59 and 00:01 local in UTC+1 and UTC−8 (fake timers plus `TZ` env).
- [ ] E2E with a mocked date (`page.clock`) and fixture daily files (a Playwright route serves `packages/cli/test/fixtures/daily/`; nothing is added under `public/daily/`):
  - play today's daily → solve → result recorded → streak shows 1
  - advance the clock one day → the DailyCard shows the new puzzle
  - a missing file shows the message
- [ ] Opening a future date URL redirects to today.

## As built (BP-30)
- `src/daily/`: `localDate.ts` (`todayLocal`, `useToday`), `dailyResults.ts` (streak and stats maths, storage validation), `dailyRepository.ts`, `dailyRoute.ts` (`resolveDailyRoute`), `useDailyPuzzle.ts` (loads the file into the game store and records the win), `monthCalendar.ts`, `formatDaily.ts`.
- `useDailyStore` holds `results`, `manifest`, `today` and the getters `todayResult`, `currentStreak`, `maxStreak` and `solvedCount`. `recordWin` takes `completedAt`, so `completedOnDay` also holds for a finished save that is reopened later.
- `useGameStore().load` takes `options.solution` (a daily's solution): Check and Hint work and `analysis.status` stays `idle`.
- `ThemeStrings.streakGlyph` is new, in every theme. `WinDialog` shows the daily streak after a daily win.
- Time-zone tests are `*.tz.test.ts`, run only by the `web-tz` Vitest project (`apps/web/vitest.tz.config.ts`, `TZ=Europe/Amsterdam`; the `todayLocal` tests set `Etc/GMT-1` and `Etc/GMT+8` themselves).
- Before `DAILY_EPOCH` (Q9) the Home card says "Today's puzzle isn't available yet" and shows no number.

> **Superseded by BP-40 (2026-12-10): the fetch path.** `dailyRepository.ts`, the manifest (`useDailyStore().manifest`, `loadManifest`) and fetching files are gone: `useDailyPuzzle` generates the daily in the worker (`daily/dailyPuzzles.ts`), or resumes the share code stored in the daily save (`daily/savedDaily.ts`). `resolveDailyRoute(dateParam, today)` has no manifest argument and returns `notStarted` before `DAILY_EPOCH`. `DailyCard` and the Home screen are replaced by `DailyHeader` on the play view; `DailyUnavailable` now offers Retry. `#/daily` redirects to `#/`.
