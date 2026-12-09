# BP-31 · Share puzzle URL and daily result

| Field | Value |
|---|---|
| Milestone | M7 |
| Size | **S** |
| Model | **Haiku 5.5** |
| Depends on | BP-30 |
| Plan refs | PLAN §6.10 (sharing, result text), §6.8 (`shareGlyphs`), §11 Q13 (hints shown in share) |

## Goal
Share a puzzle by link, and share a spoiler-free result for the daily.

## Spec

### Share helper (`src/share/share.ts`)
`shareText(text, url?)`:
1. If `navigator.share` exists and `navigator.canShare?.({ text })`: call it.
2. Otherwise: `navigator.clipboard.writeText`, then a toast "Copied!".
3. If both fail: show a dialog with the text in a read-only textarea, pre-selected.

### Share puzzle (PlayView toolbar overflow, and WinDialog)
- URL: `location.origin + location.pathname + '#/p/' + code`.
- For dailies, share `#/daily/<date>`.

### Daily result text (`buildDailyShare(result, date, params, weekResults, theme)`), pure and unit-tested
```
{appTitle} #{number} · {Ddd D Mon YYYY}
{Tier} {N}×{N} ✅ {m:ss}  💡{hintsUsed}
Week: {7 glyphs, Mon..Sun of the week containing date}
{origin}{pathname}#/daily
```
- The tier name is capitalised.
- ✅ is the theme's `shareGlyphs.solved`; 💡 is `shareGlyphs.hint`.
- Week glyphs: `solved` if that day's daily was `completedOnDay`, otherwise `unsolved`. Future days are also `unsolved`.
- **No board information** (spoiler-free).
- Date formatting uses `Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })`, with commas removed.

Example with the plain theme (Balloons theme uses 🎈/⬜/💡):
```
Balloons #42 · Thu 10 Dec 2026
Hard 8×8 ■ 4:32  ?0
Week: ■■■■□□□
https://example.org/#/daily
```

### WinDialog (daily)
Adds a **Share result** button, and also shows the streak.

## Existing code (as built in BP-33)
- Three themes exist (balloons, plain, bubblewrap). Share text must use the active theme's `shareGlyphs` and `strings`. Add a Bubble wrap case to the share E2E.

## Existing code (as built in BP-30)
- Daily results: `useDailyStore().results[date]` (`DailyResult`: `solved`, `timeMs`, `hintsUsed`, `checksUsed`, `completedOnDay`, `number`) in `src/stores/dailyStore.ts`; streaks via `currentStreak`/`maxStreak` getters. `ThemeStrings.streakGlyph` exists in all themes. Results store no tier or generator version: take them from `dailyParams(date)` and the loaded file. `WinDialog.vue` shows the daily streak but has no Share button yet.

## Acceptance criteria
- [ ] Unit snapshot tests for `buildDailyShare` (plain and balloons glyph sets, hour-plus times, a week spanning a month boundary).
- [ ] Unit tests for `shareText` fallbacks with mocked `navigator`.
- [ ] E2E (desktop-chromium with clipboard permissions): win a daily, Share result, and the clipboard text matches the expected pattern.
