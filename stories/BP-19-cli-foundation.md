# BP-19 · CLI foundation + encode/decode/validate

| Field | Value |
|---|---|
| Milestone | M4 |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-06, BP-07, BP-09 |
| Plan refs | PLAN §5 (CLI design: principles, exit codes, commands, `validate` sample) |

## Goal
The `balloons` CLI skeleton (argument parsing, input/output, exit codes) plus the three simplest commands.

## Spec

### Principles (PLAN §5)
- **No runtime deps.** Parse arguments with `node:util` `parseArgs` (strict mode; unknown flags → exit 2).
- **stdout = data only.** Diagnostics and progress go to stderr.
- JSON output always includes `"cliOutputVersion": 1`.
- Input: a positional file path, `-` for stdin, or `--code <code>`. Reject files > 64 KB (`MAX_PUZZLE_JSON_BYTES`).
- `--help` and `-h` on the root and on every command. `--version` prints `balloons <cli version> (engine <ENGINE_VERSION>, generator v<GENERATOR_VERSION>)`.
- The help footer includes the credit line: `Based on Tilepaint, a puzzle published by Nikoli Co., Ltd.`

### Exit codes (`src/exitCodes.ts`)

| Code | Meaning |
|---|---|
| 0 | ok |
| 1 | internal error (print a stack only with `--debug`) |
| 2 | usage error |
| 3 | invalid input (malformed JSON or code, bad tiling, bad targets) |
| 4 | not unique, or no solution |
| 5 | generation failed |
| 6 | `validate` only: solution field contradicts targets (`SOLUTION_MISMATCH`) |

### Files
- `src/main.ts`: subcommand dispatch, global flags (`--debug`, `--format`).
- `src/io.ts`: `readPuzzleInput(args): Promise<Result<{ puzzle, solution?, file? }>>`, `writeJson`, `writeText`.
- `src/commands/{encode,decode,validate}.ts`.

### Commands
- `balloons encode <file|->`: JSON → code on stdout (plus a newline).
- `balloons decode <code> [--format json|ascii]`: code → puzzle JSON (no solution); `ascii` uses `toAscii` with labels.
- `balloons validate <file|-> | --code <c> [--format json|text]`:
  1. Parse/validate. On failure, exit 3 (or 6 for `SOLUTION_MISMATCH`).
  2. `countSolutions(board, 2)`. If not exhausted, exit 1 with code `SEARCH_LIMIT`. If count ≠ 1, exit 4.
  3. Output: `{ cliOutputVersion, valid, solutionCount, error? }`, e.g.:
     ```json
     {"cliOutputVersion":1,"valid":false,"error":{"code":"NOT_UNIQUE","message":"2+ solutions"},"solutionCount":2}
     ```

## Tests (`packages/cli/test/`)
Spawn the built CLI with `node:child_process` (`execFile`, build in `globalSetup`). Cover:
- each exit code at least once
- stdin input
- `--code` input
- the example5 encode → `AQVBUgQCkCIyEhERng`
- decode → JSON round-trip
- unknown flag → 2
- nothing on stdout when an error occurs (errors go to stderr)

## Acceptance criteria
- [ ] All tests above pass. `pnpm --filter @game/cli build && node packages/cli/dist/main.js --help` works.
- [ ] `package.json` `bin` works via `pnpm exec balloons` in the workspace.
- [ ] No third-party runtime dependencies in `packages/cli/package.json`.
