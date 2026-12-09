# BP-20 · CLI generate, solve, grade

| Field | Value |
|---|---|
| Milestone | M4 |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-08, BP-15, BP-19, BP-39 |
| Plan refs | PLAN §5 (commands, flags, example invocations) |

## Goal
Command-line access to the generator, solver and grader, with output that scripts can consume.

## Spec

### `balloons generate`
```
--size <n> (required)  --difficulty <easy|medium|hard|expert> (required)
[--seed <s>] [--count <k>=1] [--format json|jsonl|code|ascii (default json)]
[--min-score n] [--max-score n] [--max-attempts n] [--out <dir>]
```
- Without `--seed`: generate one from `node:crypto` `randomBytes(6).toString('base64url')` (filtered to the allowed seed alphabet), and print `seed: <s>` to **stderr**.
- With `--count k`, seeds are `<seed>#1 … <seed>#k`. With `k = 1`, the seed is used as is.
- Formats:
  - `json`: the puzzle file (`toPuzzleFile` with full `meta`: id = code, seed, generatorVersion, engineVersion, tier, score, maxLevel, techniques). With `--count > 1` it outputs a JSON array.
  - `jsonl`: one puzzle file per line.
  - `code`: one code per line.
  - `ascii`: a header line `seed: … generator: v… tier: … score: … attempts: …`, then `toAscii` (no labels), then `code: …`. Multiple puzzles are separated by a blank line.
- `--out <dir>`: writes `<code>.json` files and prints their paths.
- `GENERATION_FAILED` gives exit 5 and a JSON error on stdout when the format is json.
- Progress (attempt counter) goes to stderr only when stderr is a TTY.

### `balloons solve <file|-> | --code <c> [--format json|text] [--steps]`
- Runs `countSolutions(…, 2)`, then `solveLogically` with all default techniques plus T7. Exit 4 if the puzzle isn't unique.
- JSON:
  ```json
  { "cliOutputVersion":1, "unique":true, "solutionCount":1, "solution":"01101001001011", "logical":"solved",
    "grade":{...}, "steps":[ { "technique":"line-saturation","level":1,"lines":["row 4"],
    "decisions":[{"piece":"J","value":"removed"}] }, ... ] }
  ```
  `steps` appears only with `--steps`. Lines and pieces are human-readable: lines 1-based, pieces lettered as in `toAscii`, or numbered when there are more than 62 pieces.
- Text output for example5 must match exactly (golden test; PLAN §5, updated in BP-39):
  ```
  unique: yes (1 solution)
  solution (keep): B C E H K M N
   1. saturation     row 4      pop J
   2. saturation     col 3      keep B H M
   3. saturation     col 2      pop G
   4. pair-overlap   rows 2,3   keep C; pop I
   5. saturation     row 1      pop A D
   6. saturation     row 4      keep K
   7. saturation     col 5      pop F
   8. saturation     row 2      keep E
   9. saturation     col 1      pop L
  10. saturation     row 5      keep N
  grade: medium (score 15, max level 3)
  ```

### `balloons grade <file|-> | --code <c> [--format json|text]`
JSON for example5:
```json
{"cliOutputVersion":1,"tier":"medium","score":15,"maxLevel":3,"steps":10,"techniqueCounts":{"line-saturation":9,"pair-overlap":1}}
```

## Existing code (as built in BP-19)
- Register each new command in the `COMMANDS` array in `packages/cli/src/main.ts`, using the `Command` type (`src/command.ts`).
- Reuse `ExitCode` (`src/exitCodes.ts`), `readPuzzleInput`, `writeJson`, `writeText`, `writeError` (`src/io.ts`), `parseCommandArgs` and `chooseFormat` (`src/args.ts`). New flags go in `OptionalFlag` and the `parseArgs` option table in `args.ts`.
- Exit 5 has no CLI test yet: add a real one here via `generate`.
- Tests spawn the built CLI with `runCli` (`test/helpers/runCli.ts`, supports `stdin`); `vitest.config.mjs` builds engine and CLI in `globalSetup`.
- `validate` prints its verdict on stdout even for exit 4 (PLAN §5); follow the same rule for verdict-style output.

## Existing code (as built in BP-15)
- Map `generate` errors to exit codes: `BAD_PARAMS` → 2 (usage) or 3 (bad profile file), `GENERATION_FAILED` → 5, `ABORTED` → 1. The `GENERATION_FAILED` message includes the attempt count and rejection counts.
- `--count` seeds `<seed>#k` must still be ≤ 64 characters: `generate` returns `BAD_PARAMS` otherwise.

## Acceptance criteria
- [ ] Golden tests for the `solve --steps` text and `grade` JSON for example5.
- [ ] `generate --seed x --size 6 --difficulty easy` is byte-identical across two runs, and `--count 3` gives 3 distinct puzzles.
- [ ] Every generated output passes `balloons validate` (test pipes generate → validate).
- [ ] Exit codes 4 and 5 are exercised (5 by `--max-attempts 1` on a combination that rarely succeeds, e.g. 5×5 expert).
