# UI redesign brief: pages and required behaviour

This brief is for whoever redesigns the Balloons web app UI from scratch. It lists every page, every state a page can be in, and every capability the player needs. It says **what** each part must do, not how it looks or which control it uses. Layout, visual style, the type of control, wording tone, motion and grouping are all open.

Each item is written as "a way to…" or "the player must be told…". Wherever the current app uses a specific control, that is a choice the redesign can change, unless this brief marks it as a **hard requirement**.

Sources: `PLAN.md` (§6 web app, §7 daily, §11 open questions, §13 credits) and the code in `apps/web/src` as of BP-40 (2026-12-10). If this brief and PLAN.md disagree, PLAN.md wins.

---

## 1. The game in brief

- The board is an N×N grid (5–12) covered completely by rectangular **pieces** (shown as balloons in the default theme). Pieces are 1–4 cells on a side.
- Each row and each column has one **clue**: how many of that line's cells must still be covered by standing pieces at the end. A piece adds its **width** to each row it crosses and its **height** to each column it crosses.
- Each piece is in one of three states:
  - **undecided**: the start state. It counts as standing.
  - **removed** ("popped"): gone. It no longer counts.
  - **kept** ("marked"): the player's note that it stays. It counts as standing, the same as undecided. Marking is optional.
- **Win:** every clue is exactly met by the standing pieces. Once won, the board locks.
- Every puzzle has exactly one solution and can be solved without guessing. Shared puzzles from outside the app may break this (see §4.4).
- At the start every clue is "too many standing". The player removes pieces until every clue is exact.

### Vocabulary comes from the theme (hard requirement)
The app ships three themes, and the player can switch between them:

| Theme | piece / pieces | remove / removed | keep / kept |
|---|---|---|---|
| Balloons (default) | balloon / balloons | pop / popped | keep / kept |
| Bubble wrap | bubble / bubbles | press / pressed | keep / kept |
| Plain | piece / pieces | remove / removed | keep / kept |

- Core screens must never hard-code "balloon" or "pop". All such words come from the active theme, and lint fails otherwise.
- Each theme also supplies:
  - the app title
  - the look of a piece in each state
  - an optional win effect
  - a streak glyph
  - the share-text glyphs (solved / unsolved / hint)
  - remove animation timing
  - optional sounds
- The redesign defines what a theme may customise. The neutral parts (layout, clues, navigation) belong to the core design.

---

## 2. App-wide (every page)

### 2.1 Navigation
- A way to reach, from anywhere:
  - **Today's daily** (the home page)
  - **New puzzle** (the generator)
  - **Stats**
  - **Help**
  - **Settings**
- The app title or identity also leads home.
- The current page must be identifiable, including to screen readers.
- Routes are hash-based and must keep working, because share links and old links depend on them:

| Route | Page |
|---|---|
| `#/` | Today's daily (home) |
| `#/daily` | Redirects to `#/`. Share text links here. |
| `#/daily/YYYY-MM-DD` | A past daily (archive), from the first daily (currently 2026-12-07) up to today |
| `#/new` | New puzzle |
| `#/p/<code>` | A generated or shared puzzle |
| `#/stats` | Stats |
| `#/help` | Help |
| `#/settings` | Settings |
| anything else | Redirects to `#/` |

### 2.2 App update available
- The app works offline as an installable PWA. When a new version has downloaded, the player must be told that a new version is available, and given a way to reload into it.
- This must not block play. Screen readers must hear it too.

### 2.3 Announcements for screen readers
- One polite live region, present app-wide, announces the effect of actions that have no visible focus change. The feature lists below give examples.

### 2.4 Long-running work
Making a puzzle can take from milliseconds up to several seconds on slow phones (12×12 expert, p95 about 8 s on a laptop). Anywhere a puzzle is being made:
- If it takes longer than about 150 ms, the player must see that a puzzle is being created. Show nothing for fast results, to avoid a flash.
- A way to cancel. Leaving the page also cancels.
- If it fails, the player must be told why, and the page must stay usable.

---

## 3. Home: today's daily (`#/`)

The home page **is** today's daily puzzle. Everyone gets the same puzzle for a given date, and it is generated on the device.

### 3.1 States
1. **Loading / creating:** the player must know the puzzle is on its way, with the delayed progress indication and a way to cancel (§2.4). A daily the player has already started skips this and resumes at once.
2. **Ready:** the full play experience (§5) plus the daily context (§3.2).
3. **Couldn't be made:** generation failed, timed out or was cancelled. The player needs:
   - a message that today's puzzle couldn't be made
   - a way to **retry**
   - a way to **play a random puzzle** instead (it uses the last chosen size and difficulty, and shows creation progress and failure the same way as §2.4)
4. **Not started yet:** the device clock is before the first daily. Tell the player the date of the first daily, and offer a way to play a random puzzle.

### 3.2 Daily context (shown with the puzzle)
- The date, in the player's local calendar.
- The daily number (#1 = first daily).
- Size and difficulty, e.g. "8×8 medium". The schedule is fixed by weekday, so the player can learn it:

  | Day | Size | Difficulty |
  |---|---|---|
  | Mon | 6×6 | easy |
  | Tue | 7×7 | easy, harder half |
  | Wed | 7×7 | medium |
  | Thu | 8×8 | medium, harder half |
  | Fri | 9×9 | hard |
  | Sat | 10×10 | hard, harder half |
  | Sun | 10×10 | expert, harder half |

- The current streak, in days.

### 3.3 First-visit introduction
- On a player's first visit (no saved data), offer a short invitation to learn the game ("learn in a minute"), with a way to go to the tutorial and a way to dismiss it.
- Once dismissed it never comes back. Today it also disappears once the player has any saved data.

### 3.4 Day rollover
- "Today" is the device's **local** date. If the app is left open past midnight and the player hasn't started the old day's puzzle, it moves to the new day's puzzle on its own. If they are mid-puzzle, it leaves them alone, and the next visit to home shows the new day.

### 3.5 On winning a daily
- The result is recorded: time, hints used, checks used, and whether it was solved **on the day**.
- The streak counts consecutive days solved on their own date. Archive solves are recorded but don't extend the streak. Hints and checks don't break it.
- The win moment shows the streak and offers a way to share the result (§5.9).

---

## 4. Past daily (`#/daily/:date`) and puzzle by code (`#/p/:code`)

Both use the same play experience as home (§5), with these differences.

### 4.1 Past daily
- Same daily context as §3.2, for that date.
- The same states as §3.1. A failure message refers to "this puzzle", not "today's".
- Dates before the first daily, or in the future, redirect home.
- After winning, offer a way to go to today's daily. That option isn't needed when the solved puzzle *is* today's.

### 4.2 Generated or shared puzzle
- Reached from New puzzle (a freshly made puzzle always lands on its own `#/p/<code>` URL), from a shared link, or from "continue".
- The puzzle's own context: size, and difficulty when known. Today difficulty isn't shown here; consider adding it.

### 4.3 Invalid code
- If the code in the URL can't be decoded, tell the player the code isn't valid, and offer a way to make a new puzzle.

### 4.4 Puzzle checks (shared codes only)
A shared code is checked in the background after it opens. Play is allowed straight away.
- While the check runs, **Check** and **Hint** aren't available yet. The player should be able to tell why, or at least that they're coming.
- The player must be told, without blocking play, if:
  - the puzzle has **more than one solution** ("any valid answer counts"; Check and Hint stay unavailable)
  - the puzzle has **no solution**
  - the puzzle **couldn't be verified** (timeout)

---

## 5. The play experience (shared by §3 and §4)

### 5.1 The board (core of the redesign)
- Shows the N×N grid with every piece at its true size and position, and one clue per row and per column, each clearly tied to its line.
- Each piece's state (undecided, removed, kept) must be **distinguishable without colour**, e.g. by shape, pattern or marker, and in grayscale.
- Removed pieces must still show where they were, so the player can restore them and can read the grid.
- Must fit phones: N ≤ 10 should fit a 360×640 screen without scrolling. Sizes 11–12 are allowed to feel cramped, and New puzzle warns about that (§6). 10×10 on a 360 px wide phone is about 30 px per cell.
- A piece may be flagged as:
  - **part of the current hint** (its lines too)
  - a **mistake** (after Check or "show me")

  Both flags must be visible without colour alone, and announced.
- When locked (won), the board can still be explored but not changed.

### 5.2 Clues
Each clue shows its target number and a **status**, computed from cells covered by standing (undecided + kept) pieces:

| Status | Meaning the player must get | Current signal (replaceable) |
|---|---|---|
| over | N squares too many still standing: remove more. Normal while playing, so not an error. | "−2" |
| exact | satisfied | ✓ |
| under | too few standing: too many removed. This is an error. | "⚠ +1" |
| kept too many | the pieces marked **kept** already cover more than the target. Removing can't fix it; a kept mark is wrong. | "⚠" |

- Status must not rely on colour.
- The size of the difference (how many squares) should be readable.
- Clues can be highlighted as part of a hint.
- **Hard requirement:** every clue has a full spoken label, 1-based, counting "squares", e.g.:
  - "Row 3: needs 4 squares, 6 standing, 2 too many"
  - "Row 3: needs 4 squares, satisfied"
  - "Row 3: needs 4 squares, only 3 standing, too many popped"
  - "…kept balloons already cover too many squares"

  Tests check these strings.
- **A list of all clues as text**, navigable by keyboard, for screen-reader users who want an overview without walking the board.

### 5.3 Acting on pieces
Two actions plus clear. **Remove** is the main action. **Keep** is the secondary one.

| Action | undecided → | removed → | kept → |
|---|---|---|---|
| remove (main) | removed | undecided (restore) | removed |
| keep (secondary) | kept | kept | undecided |
| clear | — | undecided | undecided |

Input methods. All are required unless noted:
- **Mouse:** main click removes or restores; secondary (right) click toggles kept. The context menu must not appear on the board.
- **Touch:**
  - A tap applies the current **tool**. The player needs a way to choose the tool: remove or keep.
  - A **long-press** (about 400 ms) applies the other action, whatever the tool is.
  - The current tool must always be visible and stated.
- **Drag-paint (mouse and touch):** press on a piece and drag across others. Every piece crossed gets the same change as the first one. The whole stroke undoes in one step. Today a touch drag starting on a piece doesn't scroll the page.
- **Cycle mode** (a setting, §9): one tap or click cycles undecided → removed → kept → undecided. There's no tool choice in this mode, so hide or disable it.
- **Keyboard:** see §5.8.
- Optional **sound** on remove and on win (off by default, §9). It only starts after a player action.
- The theme may animate removal. Reduced motion must replace it with a short fade or nothing.

### 5.4 History
- A way to **undo** and **redo**. They are unavailable when there's nothing to undo or redo.
- A way to **reset** (clear all moves). It needs **confirmation** first, and is unavailable when the board is untouched. Reset itself can be undone as one step.
- Undo and redo announce which piece changed back.

### 5.5 Timer
- Counts play time only while the page is visible and the puzzle unsolved. Shown as m:ss, or h:mm:ss past an hour.
- Can be hidden (setting). It still counts when hidden.
- Survives reloads, together with the rest of the game.

### 5.6 Check
- A way to **check for mistakes**: compares the player's removed and kept marks with the solution.
  - If there are none: say "no mistakes so far" briefly, then let it fade.
  - If there are some: say how many, and flag each wrong piece on the board until the next move.
- Every use is counted (checks used) and shown in daily results.
- Unavailable before the solution is known (§4.4) and after winning.

### 5.7 Hint
- A way to ask for a **hint**. Every new hint is counted. Asking again while a hint is open repeats it without counting.
- There are three hint outcomes:
  1. **There's a mistake on the board**: offer a way to have it **shown**. That flags one wrong piece and names it.
  2. **A logical step**: a sentence in the theme's words that explains the reasoning, e.g. "Row 3 has room for only 1 more square from these 2 balloons, so row 2 still needs this one". The lines and pieces involved are highlighted on the board. Offer a way to **apply** the step: it makes the moves as one undoable action.
  3. **No simple step found**: suggest Check.
- A way to dismiss the hint. Keyboard focus must then go back to the board.
- Any move clears the hint, its highlights and the mistake flags.
- Hint text can be long, so it needs room to be read on phones.

### 5.8 Keyboard play (hard requirement)
- The board is **one tab stop**. Inside it, the arrow keys move between pieces by grid position. Moving off a large piece goes to the neighbouring piece in that direction.

| Key | Action |
|---|---|
| Arrows | move between pieces |
| Home / End | first or last piece in the row |
| Page Up / Page Down | first or last piece in the column |
| Space / Enter | remove or restore |
| K or . | toggle kept |
| Backspace / Delete | clear |
| Ctrl/Cmd+Z | undo |
| Ctrl/Cmd+Shift+Z, Ctrl+Y | redo |
| H | hint |
| C | check |
| R | reset (with confirmation) |
| ? | show shortcut help |

- A way to **see the list of shortcuts** from the play page.
- Shortcuts must not fire while typing in a field or inside an overlay.
- Visible focus is required, at least 3 px. The focused piece must stand out from hint and mistake flags.

### 5.9 Sharing
- A way to **share the puzzle** at any time:
  - a daily shares `…/#/daily/<date>`
  - other puzzles share `…/#/p/<code>`
- A way to **share a daily result** after solving a daily. The result is spoiler-free text built from the theme glyphs. Its format is fixed, so keep it:
  ```
  Balloons #42 · Thu 10 Dec 2026
  Hard 8×8 🎈 4:32  💡0
  Week: 🎈🎈🎈🎈⬜⬜⬜
  https://<host>/#/daily
  ```
  The week row covers Mon–Sun, and marks the days solved on their own date.
- Delivery order:
  1. the system share sheet, if there is one
  2. otherwise, copy to the clipboard and say "Copied!" (visible briefly, and announced)
  3. otherwise, show the text, pre-selected, so the player can copy it by hand, with a way to close
- The share confirmation must be visible wherever the player is at that moment, including the win moment.

### 5.10 Winning
When the last clue becomes exact:
- The board locks and the timer stops. The theme's win effect plays, unless motion is reduced. The win is announced.
- The player is shown the win, and focus moves to it. What the player can do from there:
  - see the **streak** (dailies)
  - **share the result** (dailies)
  - **share the puzzle**
  - start a **new puzzle** (goes to New puzzle)
  - go to **today's daily** (unless this is today's daily)
  - **go back and look at the solved board**
- PLAN also asks for the **solve time** here. It isn't shown at the moment, so add it.
- Coming back to a puzzle that's already won shows the locked board, without replaying the win moment.

### 5.11 Persistence (behaviour the UI relies on)
- Every move is saved automatically, a short debounce after the move, and also when the page is hidden or closed. Reloading resumes exactly where the player was: marks, history, time, hints and checks used.
- The 30 most recent games are kept. Finished games are dropped first.
- No accounts, no server, no analytics, no cookies. Everything is in local storage.

---

## 6. New puzzle (`#/new`)

### 6.1 Continue
- If there's an unfinished free-play game (not a daily), offer a way to **continue the most recent one**. Show its size and time played. The difficulty isn't saved today, so it can't be shown.

### 6.2 Make a new puzzle
- A way to choose **size** (5×5 … 12×12) and **difficulty** (easy, medium, hard, expert). Both choices are remembered for next time.
- Not every combination is offered: 5×5 has easy and medium only. Combinations that aren't offered can't be chosen, and the player should be able to see that, and why ("not available at this size"). If a new size doesn't offer the chosen difficulty, move the choice to the first one it does offer.
- For sizes 11–12, note that a bigger screen is recommended.
- A way to **start**, with the progress, cancel and failure handling from §2.4. On success the player lands on the new puzzle's page.

### 6.3 Open a shared puzzle
- A way to enter a **puzzle code or a full share link**. Either works, and surrounding whitespace is ignored. It then opens that puzzle.
- If the input is invalid, say so next to the field, accessibly, without leaving the page.

---

## 7. Stats (`#/stats`)

Daily results only. Free play isn't tracked here.
- **Current streak**, with the theme's streak glyph as decoration.
- **Longest streak.**
- **Dailies solved** (total).
- **Average solve time for each weekday** (Mon–Sun). Show "none" for weekdays with no solves. The difficulty varies by weekday, so this comparison means something.
- **A month calendar** of dailies:
  - A way to move to the previous and next month, limited to the month of the first daily and the current month.
  - Each day shows one of these statuses, distinguishable without colour:
    - **solved on the day**
    - **solved later** (from the archive)
    - **missed**
    - **open** (today, not solved yet)
    - **no puzzle** (before the first daily, or in the future)
  - Every day with a puzzle is a way to **open that daily**. This is the only way into the archive.
  - The meaning of the statuses is explained on the page.
  - Each day's date and status is spoken in full to screen readers.

---

## 8. Help (`#/help`)

### 8.1 Rules
- Explain the rules in **our own words**. **Hard requirement:** never copy Nikoli's text. The explanation must cover:
  - pieces cover the grid
  - each number counts the squares that are still covered in its line
  - a long piece counts more in its own row than in each column it crosses
  - remove pieces until every number is exact
  - how to remove and how to mark kept (click or tap; right-click or long-press)
  - there is one solution and no guessing is needed
- A **legend of the clue statuses** (over, exact, under, kept too many) using the same signals as the board.
- The **keyboard shortcuts** (same list as §5.8).

### 8.2 Interactive tutorial
- An original 4×4 puzzle, played on the real board with all the usual input methods. It is guided step by step:
  - Show progress ("Step 2 of 5").
  - The current step's explanation (hint wording) plus how to do it with mouse, touch or keyboard.
  - Highlight the lines and pieces the step is about.
  - The touch tool switches by itself to what the step needs.
- A **wrong move** is flagged, the player is told "not quite, try again", and the move is undone by itself after about 1 s. Further moves are ignored meanwhile.
- A way to **start over** at any time.
- **Done:** say they've got it, then offer a way to **start a first real puzzle** (6×6 easy, with progress and cancel as in §2.4) and a way to **replay the tutorial**.
- Every step and outcome is announced.
- The tutorial doesn't touch saved games or stats.

### 8.3 Credits (hard requirement, word for word)
> Balloons is based on **Tilepaint**, a logic puzzle published by Nikoli Co., Ltd., with original puzzles and presentation. Learn the original: https://www.nikoli.co.jp/en/puzzles/tilepaint/.
> Balloons is not affiliated with or endorsed by Nikoli.

- The link is a plain external link that opens a new tab, and nothing loads from that site.
- A note that sounds are made in the browser, so there are no third-party sound files.
- A way to open the **open-source licences** (`licenses.txt`).
- Never use "Tilepaint" or "Nikoli" as branding.

### 8.4 About this app: AI-assistance disclosure (BP-41)
- A section of its own, separate from Credits, saying that the app was designed and built with the help of an AI assistant (a large language model), and that people reviewed it.
- It also says that the puzzles come from the app's own generator, not from AI.
- The wording is fixed in PLAN §13.4 once BP-41 lands. Voluntary, not a legal requirement.
- It must be findable by screen-reader heading navigation.

---

## 9. Settings (`#/settings`)

All settings save immediately and persist.

| Setting | Options | Default |
|---|---|---|
| Theme | Balloons, Bubble wrap, Plain | Balloons |
| Input mode | "Tool and long-press" (two actions) / "Tap cycles" (§5.3) | two actions |
| Reduced motion | Follow system / On / Off | Follow system |
| Sound | on / off | off |
| Show timer | on / off | on |

- Changing the theme takes effect straight away, everywhere: words, piece looks and share glyphs.
- The two-action input default is provisional (Q3). It will be decided after a mobile playtest, so the design must support both modes.
- A way to **clear all data**: saved games, daily results, streaks and settings. It needs explicit **confirmation**, says it can't be undone, then restarts the app fresh.

---

## 10. Interruptions inventory

These moments take over the player's attention. The redesign decides their form (overlay, inline, sheet, toast…). For each, the behaviour is:

| Moment | Must offer | Notes |
|---|---|---|
| Creating a puzzle (> 150 ms) | progress, cancel | §2.4 |
| Confirm reset | confirm, cancel | via the reset action or the R key |
| Confirm clear all data | confirm, cancel | Settings |
| Win | §5.10 options | focus moves here |
| Keyboard shortcuts | the list, close | via the ? key |
| Manual copy fallback | pre-selected text, close | can appear on top of the win moment |
| Hint | text, apply / show me, close | §5.7 |
| Short confirmations | "Copied!", "No mistakes so far", "N mistakes found" | brief, also announced |
| Update available | reload | §2.2 |
| Puzzle-check notes | multiple, none or unverified solutions | §4.4, persistent and non-blocking |

Anything that blocks the page must:
- trap focus
- close with Escape, where that is safe
- give focus back to where it was when it closes

---

## 11. Cross-cutting requirements

### Accessibility (WCAG 2.2 AA, required, not polish)
- Everything can be played with the keyboard alone, and nothing depends on hover.
- Contrast is at least 4.5:1 for text and at least 3:1 for state graphics. All states are distinguishable in grayscale and with colour-vision deficiencies.
- Interactive targets are at least 24×24 px. Board pieces at 12×12 on phones are a documented exception.
- Works at 200 % zoom and reflows at 320 px.
- The board is announced as a "puzzle board" with instructions. Each piece has a label like "Balloon, 2 wide by 1 tall, row 1, columns 1 to 2, undecided", plus "part of the hint" or "mistake" when flagged.
- Each move announces its result, e.g. "Popped. Row 1: satisfied. Column 2: 1 square too many." A drag stroke announces "N balloons changed." A move that wins adds "Solved!".
- All numbers shown to people are **1-based**.
- Respect `prefers-reduced-motion` and the Reduced motion setting.

### Responsive
- Phones first: 360×640 up to desktop, in portrait and landscape. On narrow screens the play controls should be reachable with the thumb. Respect iOS safe areas.
- Board cell size is limited by both width and height.

### Privacy and security (hard requirements)
- No third-party requests at runtime: no CDNs, web fonts, analytics or embeds. Use system fonts or self-hosted fonts.
- The CSP stays strict: `default-src 'self'` and similar. Inline styles are allowed only for CSS variables.
- Never render user-provided text as HTML.

### Content
- English only for v1. Keep all wording in one place, ready for translation (Q15).
- The app currently uses the light colour scheme only. A dark scheme is open.

---

## 12. Known gaps and open questions the redesign can address

- **Solve time** isn't shown at the win moment (PLAN asks for it).
- **Difficulty** isn't shown on generated or shared puzzles, or on Continue (the save doesn't store it).
- On a 360×640 phone the play controls wrap, and Hint ends up below the fold.
- The Reduced motion setting is saved but only partly honoured.
- The "under" wording ("too many popped/pressed") reads oddly.
- On phones the Help page's shortcut list pushes the tutorial down.
- The first-visit introduction stays until it is dismissed.
- There's no dark scheme.
- Open product questions that affect the UI:
  - **Q3**: input model (two actions vs cycle as the default)
  - **Q14**: whether 12×12 should be offered on small screens
  - **Q17**: whether non-unique imported puzzles should be playable at all
