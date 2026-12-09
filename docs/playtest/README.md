# Playtest pack

80 puzzles at 8×8: 20 per difficulty, numbered in a shuffled order so the number doesn't tell you the difficulty. The goal is to check whether the grades *feel* right (PLAN §9). Made with generator v2 by `pnpm playtest:pack` (BP-21); the same command always writes the same pack for the same generator version.

## What's here

| File | What it is |
|---|---|
| `puzzles/NN.txt` | One printable puzzle: the board with its clues, and its share code |
| `codes.txt` | All share codes, one per line, for playing in the app |
| `answer-key.md` | **Don't open it until you're done.** Difficulty, score and solution of each puzzle |

## How to play a puzzle

- **In the app:** open `#/p/<code>` (for example `http://localhost:5173/#/p/<code>` with `pnpm --filter @game/web dev`).
- **On paper:** print `puzzles/NN.txt` in a monospaced font. The number left of each row and above each column is how many squares in that line must stay covered by balloons. Pop (cross out) balloons until every clue is exact. Every puzzle has exactly one solution and can be solved by reasoning; the hardest ones may need one "what if this balloon stayed?" step.

## What to record

1. Solve the puzzles in number order, or pick them at random; don't look at the answer key.
2. Time each one from first look to solved. Stop at 30 minutes and mark it as given up.
3. Right after solving, rate how hard it **felt** from 1 (trivial) to 5 (very hard).
4. Log one row per puzzle in the shared sheet, with these columns:

   | code | size | felt (1-5) | minutes | gave up? | notes |
   |---|---|---|---|---|---|

   Put the share code in `code` and `8` in `size`. Use `notes` for anything that stood out: the step where you got stuck, a deduction that felt like guessing, a board that looked too easy, mis-taps in the app.

5. Store the sheet in Google Workspace with its classification label (C – Internal). It holds no personal data beyond your initials; don't add any.

## What happens next

A follow-up tuning story compares the felt ratings and times with the answer key, per tier, and adjusts the size profiles and grading thresholds in the engine (each change is a new generator version). See `docs/calibration.md` for how the current values were chosen.

## Known bias

The difficulties use different piece sizes (easy has the biggest pieces, expert mostly 1×1 and 1×2), so a tester can often guess the tier from how the board looks. Rate the puzzle as you experienced it anyway; the interesting question is whether the *order* of the felt ratings matches the grades, and how far apart they are.
