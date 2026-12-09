# BP-17 · Engine daily module (seed, schedule, number)

| Field | Value |
|---|---|
| Milestone | M3 |
| Size | **S** |
| Model | **Haiku 5.5** |
| Depends on | BP-15, BP-39 |
| Plan refs | PLAN §7.2 (seed scheme), §7.4 (weekday schedule), §11 Q9 (launch date) |

## Goal
Daily-puzzle parameters live in the engine, so that the CLI (which generates the files) and any future port agree on them exactly.

## Spec (`src/daily.ts`)
```ts
export const DAILY_EPOCH = '2027-01-01';   // OPEN-QUESTION Q9: launch date; placeholder
export interface DailyParams extends GenerateParams { weekday: 1|2|3|4|5|6|7 }   // 1 = Monday
export function isIsoDate(s: string): boolean;              // strict YYYY-MM-DD, real calendar date
export function dailySeed(isoDate: string): string;         // "daily:" + isoDate
export function weekdayOf(isoDate: string): 1|2|3|4|5|6|7;
export function daysBetween(a: string, b: string): number;  // b - a in days
export function addDays(isoDate: string, n: number): string;
export function dailyNumber(isoDate: string): number;       // daysBetween(DAILY_EPOCH, date) + 1; throws RangeError if < 1
export function dailyParams(isoDate: string): DailyParams;
export const DAILY_SCHEDULE: Record<1|2|3|4|5|6|7, { size: number; tier: Tier; minScore?: number }>;
```
- **`Date` is banned in the engine.** Implement the calendar arithmetic with integer "days from civil" (Howard Hinnant's algorithm), proleptic Gregorian, valid for years 2000–2199.
- Schedule (PLAN §7.4). The `minScore` values for "upper half" are filled in by BP-21; until then leave them `undefined` with `// TODO(BP-21)`.

| Weekday | size | tier | band |
|---|---|---|---|
| 1 Mon | 6 | easy | any |
| 2 Tue | 7 | easy | upper half |
| 3 Wed | 7 | medium | any |
| 4 Thu | 8 | medium | upper half |
| 5 Fri | 9 | hard | any |
| 6 Sat | 10 | hard | upper half |
| 7 Sun | 10 | expert | upper half |

- `dailyParams` returns `{ size, tier, minScore, weekday }` from the schedule.
- Changing the schedule changes generator output for dailies, so it **bumps `GENERATOR_VERSION`** (mention this in a code comment).

## Existing code (as built in BP-15)
- `generate` returns `GENERATION_FAILED` after `maxAttempts` (default 2000) when a `minScore`/`maxScore` band is out of reach for that tier and size. Pick daily score bands from measured percentiles (BP-21), not by guess.

## Acceptance criteria
- [ ] `weekdayOf('2026-12-09') === 3` (Wednesday), `weekdayOf('2027-01-01') === 5` (Friday), and `weekdayOf('2000-01-01') === 6` (Saturday).
- [ ] Leap years: `isIsoDate('2028-02-29')` is true and `isIsoDate('2027-02-29')` is false; `addDays('2028-02-28', 1) === '2028-02-29'`.
- [ ] Property test: `addDays(d, n)` then `daysBetween(d, ·) === n`; `weekdayOf` advances by 1 mod 7 per day.
- [ ] `dailyNumber(DAILY_EPOCH) === 1`.
- [ ] No `Date` usage (lint passes).
