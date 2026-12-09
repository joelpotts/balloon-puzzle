# BP-38 · Terminal play (optional)

| Field | Value |
|---|---|
| Milestone | M8 (optional) |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-20 |
| Plan refs | PLAN §5 (`balloons play`, optional), §3.2 (rules, history, `nextStep`) |

## Goal
`balloons play` lets developers and testers play a puzzle in the terminal. It doubles as proof that the engine is fully usable outside the web app.

## Spec
```
balloons play <file> | --code <c> | --size <n> --difficulty <t> [--seed <s>]
```
- Interactive only (if stdin isn't a TTY, exit 2 with a message). Because stdin carries the keys, `-` (puzzle from stdin) is not accepted: it is a usage error (exit 2). Use `node:readline` with `emitKeypressEvents` and `setRawMode`. **No third-party deps.**
- Render with ANSI escapes (clear the screen and redraw on each key):
  - the board via a variant of `toAscii` with marks:
    - REMOVED cells show `·`
    - KEPT pieces show `●`
    - the cursor cell shows inverse video
  - clue status suffixes on targets: `-2`, `✓`, `!`
  - a footer with key help, the elapsed time and the hint text
- Keys:

| Key | Action |
|---|---|
| arrows | move the cursor (same navigation rules as BP-26; reuse the pure `nextFocusPiece` logic by moving it into the engine as `neighbourPiece(board, cell, dir)`, and update the BP-18 API snapshot) |
| `space` | remove toggle |
| `k` | mark toggle |
| `u` | undo |
| `r` | redo |
| `h` | hint (`nextStep` + a short technique name and highlighted lines) |
| `c` | check (needs the solution) |
| `Home` / `End` / `PgUp` / `PgDn` | jump to the first or last piece of the row or column (same as the web app) |
| `q` / `Ctrl+C` | quit (restores the terminal) |

- Win: print "Solved in m:ss" and exit 0. Quit before solving: exit 0, after printing the share code.
- Respect `NO_COLOR` (fall back to plain characters, no inverse video).

## Acceptance criteria
- [ ] Pure parts (rendering a frame string from state, key → action mapping) are unit-tested without a TTY.
- [ ] A scripted test drives a pseudo-terminal by spawning with a simulated key sequence (for example via `node-pty` as a **dev-only** dependency, or by testing the pure state machine only; justify the choice) and solves example5.
- [ ] The terminal state is always restored (raw mode off, cursor visible) on exit, Ctrl+C and errors.
