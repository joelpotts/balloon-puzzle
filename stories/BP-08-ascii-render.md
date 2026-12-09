# BP-08 · ASCII board renderer

| Field | Value |
|---|---|
| Milestone | M1 |
| Size | **S** |
| Model | **Haiku 5.5** |
| Depends on | BP-02 |
| Plan refs | PLAN §3.3 (ASCII example), §5 (CLI `--format ascii` sample) |

## Goal
A pure `toAscii` used by the CLI, by test failure messages and in docs.

## Spec (`src/ascii.ts`)
```ts
export function toAscii(b: Board, opts?: { labels?: boolean; marks?: Marks; solution?: Solution; targets?: boolean /* default true */ }): string;
```
Layout, with each cell 3 chars wide plus 1 border char:
- First line: column targets, each right-aligned so that its last digit sits above the cell centre.
- Border lines use `+` at every corner. A segment is `---` where the two cells it separates belong to different pieces (or at the outer edge), otherwise `   `.
- Cell lines: the row target right-aligned in 2 chars, then 2 spaces. A `|` appears where horizontally adjacent cells belong to different pieces (and at the edges), otherwise a space.
- Cell content (centre char):
  - `labels: true` puts the piece label in its **top-left** cell. Labels are `A–Z`, then `a–z`, then `0–9`; with more than 62 pieces, labels are omitted.
  - With `marks` or `solution`: every cell of a removed piece shows `.`, and a KEPT-marked piece shows `o` in its top-left cell (unless a label is shown).
- No trailing spaces on any line, and lines are joined with `\n` with no trailing newline.

**Expected output** for example5 with `labels: true` (golden test):
```
      2   1   1   1   1
    +---+---+---+---+---+
 2  | A     | B | C     |
    +---+---+   +   +   +
 2  | D | E |   |       |
    +   +---+---+---+---+
 3  |   | F     | G | H |
    +   +---+---+---+   +
 2  |   | I         |   |
    +---+   +   +   +   +
 1  | J |           |   |
    +---+---+---+---+---+
```
With `labels: true, solution: keep 1101001100`, cells of C, E, F, I and J show `.` instead of blanks, and their labels are replaced by `.`.

## Acceptance criteria
- [ ] Golden string tests for the two outputs above (the second is generated once, eyeballed and committed).
- [ ] A 12×12 board renders with two-digit targets aligned (test with a target of 10+).
- [ ] No trailing whitespace on any line (assert in test).
