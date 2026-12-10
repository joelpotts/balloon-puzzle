---
name: run-app
description: Use to launch the Balloons web app and look at it in a real browser: after any UI change under apps/web, when asked to run, start, screenshot or check the app, or to confirm a story works beyond its tests. Covers starting the Vite dev server, useful routes and test puzzles, faking the date for daily puzzles, mobile/dark/reduced-motion/time-zone checks, keyboard checks, and reading screenshots and the accessibility tree with the bundled look.mjs script.
---

# Run and look at the web app

Passing E2E tests proves the journeys the tests cover. It doesn't prove the page looks right, reads well with a screen reader, or works on a phone. Use this skill to **look**. It works headless, with no browser tools needed: `look.mjs` drives Playwright's Chromium, which `apps/web` already depends on.

## 1. Start the dev server

Run it as a **background** command (it never exits), from the repo root:
```sh
pnpm --filter @game/web dev --port 5173 --strictPort
```
Then wait until it answers (no `sleep`):
```sh
curl -s -o /dev/null -w "%{http_code}\n" --retry 30 --retry-connrefused --retry-delay 1 http://localhost:5173/
```
`200` means ready. If port 5173 is taken, the server exits with an error. Another dev server is probably running already: reuse it, or pick another port and pass `--base` to the script.

The dev server reloads on save, so you can keep it running while you edit. **Stop it when you're done** (stop the background task); don't leave it running at the end of your turn.

A server started inside a git worktree keeps running after the worktree is removed, and then blocks port 5173 for everyone. Before you finish, check nothing of yours is still listening:
```sh
lsof -nP -iTCP -sTCP:LISTEN | grep -E ':(5173|4173|51[0-9][0-9])' || echo "no dev servers"
```
For any match, check whose it is (`lsof -p <pid> -a -d cwd`). Stop it only if its folder is your checkout or worktree; otherwise leave it and mention it.

If Chromium is missing: `pnpm --filter @game/web exec playwright install chromium`.

## 2. Look at pages

```sh
node .claude/skills/run-app/look.mjs [options] <route> [<route> ...]
```
Routes are hash routes **without** the `#`: `/`, `/p/AQUFEBEAGACANCFCNDIt`. For each route the script prints:
- the final URL (shows redirects)
- the screenshot path (a full page PNG), plus a `.aria.yml` file next to it holding the full accessibility tree
- the focused element, after any `--keys`
- the first 60 lines of the **accessibility tree**: roles, names and headings, which is what a screen reader announces
- **problems**: console errors and warnings, uncaught page errors, failed requests, and any request to another origin (CLAUDE.md forbids those). The exit code is 1 if there were any.

**Open each screenshot with the Read tool and actually look at it.** Check layout, overflow, contrast, and that states differ without colour.

| Option | Use it to check |
|---|---|
| `--mobile` | iPhone-sized viewport with touch: layout at 390 px, tap targets |
| `--dark` | `prefers-color-scheme: dark` (only matters once the app supports dark mode) |
| `--reduced-motion` | `prefers-reduced-motion: reduce`: no animation should run |
| `--date 2026-12-09` | fixes the browser clock at 12:00 local time on that day, for daily-puzzle and timer features; the daily of that date is always playable from 2026-12-07 on |
| `--tz Pacific/Auckland` | time zone, for "today is the player's local date" bugs |
| `--keys Tab,Tab,Enter` | presses keys after load, then reports what has focus: keyboard play |
| `--out <dir>` | where screenshots go. Use the session scratchpad, never the repo |
| `--base <url>` | another server, e.g. `http://localhost:4173` for `vite preview` |

## 3. Useful routes and puzzles

| Route | What it shows |
|---|---|
| `/` | today's daily (the home page): the app generates it in the worker from the date, so it works from `DAILY_EPOCH` (2026-12-07) on. Combine with `--date` |
| `/new` | the puzzle generator: Continue, New puzzle panel, import a code |
| `/p/AQUFEBEAGACANCFCNDIt` | the PLAN §3.3 5×5 example (solution keep `01101001001011`, i.e. keep B C E H K M N). The main test puzzle for board, input, hints and win |
| `/p/AQUFEBEAGACANCFCNDIu` | the same code with a broken checksum: must show a friendly error, not crash |
| `/daily`, `/daily/2026-12-09` | `/daily` redirects to `/`; `/daily/<date>` is an archive daily, from `DAILY_EPOCH` to today (earlier, future or malformed dates redirect to `/`). Generated on the device, there are no daily files |
| `/stats`, `/help`, `/settings` | the other screens. Help must include the PLAN §13.3 credit text word for word |
| `/anything-else` | must redirect to `/` |

More puzzles: the technique fixtures in `packages/engine/test/fixtures/techniques/*.json` are small puzzle files. Once the CLI exists (BP-19), `pnpm exec balloons generate …` prints share codes for any size and tier.

## 4. What to check for a UI change

Go through the parts that apply:
- **Renders right:** desktop and `--mobile` screenshots, read and inspected. Nothing overlaps, overflows or is cut off.
- **No problems:** the script reports `problems: none` on every route you touched.
- **Accessible:** the accessibility tree names every piece and clue (1-based: "row 3", not "row 2"). Buttons have names. There's one `h1` per screen.
- **Keyboard:** reach and use the feature with `--keys` only. Focus is visible in the screenshot.
- **Without colour:** states differ by shape, pattern or text too, not only by colour.
- **Motion:** with `--reduced-motion`, nothing animates.
- **Theme seam:** no theme wording appears outside what `useTheme().strings` provides.

## 5. Report

In your report, say what you looked at (routes and options), what you saw, and the screenshot paths (full absolute paths). If you couldn't run it (server failed, Chromium missing), say so plainly. Don't claim a visual check you didn't do.
