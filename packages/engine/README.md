# @game/engine

The rules, solver, generator, grader, file formats and daily schedule of a logic puzzle (see
[Credits](#credits)). This README is also the **porting reference**: the formats, the RNG and the
grading rules below are written so that another platform or language can reproduce the engine
bit for bit. [`PLAN.md`](../../PLAN.md) is the design source of truth; if the two ever disagree,
PLAN.md wins and this file is the bug.

## What the engine is

- **Pure functions over plain JSON data.** No classes in the public API, no `enum`s. Puzzles,
  boards, marks, steps and grades are plain objects and arrays that survive `JSON.stringify`. The
  only stateful value is the `Rng` returned by `createRng`.
- **Zero runtime dependencies.** `package.json` has no `dependencies`; `pnpm check:engine-deps`
  enforces it.
- **No platform APIs.** Lint bans these globals inside `src/`: `window`, `document`, `navigator`,
  `localStorage`, `sessionStorage`, `process`, `globalThis`, `setTimeout`, `setInterval`,
  `TextEncoder`, `TextDecoder`, `crypto`, `Intl`, `Date`, `Buffer`, and `Math.random`. Randomness
  comes from `createRng(seed)`; dates are plain `YYYY-MM-DD` strings handled with integer maths.
- **Deterministic.** The same seed, params and `GENERATOR_VERSION` give the same puzzle on every
  platform. All RNG maths is 32-bit integer maths.
- **Theme-neutral.** The engine says piece, line, target, `REMOVED`, `KEPT` and `UNKNOWN`. It
  never says "balloon" or "pop".
- **0-based data.** Everything the engine returns is 0-based; anything shown to people (rows,
  columns, piece numbers) is 1-based and is the caller's job.
- **Errors.** Untrusted input returns `Result<T>`: `{ ok: true, value }` or
  `{ ok: false, error: { code, message, path? } }`. Functions throw only on programmer error
  (a malformed `Board`, a `Move` whose `from` does not match, an invalid seed).

## Terminology

The rules: a puzzle is an N×N grid tiled exactly by rectangular **pieces**. Each row and each
column (a **line**) has a **target**: the number of its **cells** that must be covered by pieces
that stay. The player decides, for every piece, whether it stays or goes. Targets count cells, not
pieces: a 3-wide piece standing in a row adds 3 to that row's count, and 1 to each of the three
columns it crosses.

| Engine term | Balloons theme term | Meaning |
|---|---|---|
| piece | balloon | axis-aligned rectangle of cells |
| line | row / column | one of the 2N constraints; line ids are rows `0..N-1`, then columns `N..2N-1` |
| target | clue | required number of the line's **cells** covered by standing pieces |
| weight | none | cells of one piece inside one line: its `width` in a row, its `height` in a column |
| `REMOVED` | popped | the piece is eliminated |
| `KEPT` | marked as kept | the piece is asserted to stay |
| `UNKNOWN` | undecided | no decision yet; **counts as standing** |
| standing | unpopped | `UNKNOWN` or `KEPT` |

Structural facts (PLAN §2): a row and a column share at most one piece; two parallel lines that
share a piece give it the same weight; no two pieces touch exactly the same set of lines; targets
range over `0..N`; and the sum of the row targets equals the sum of the column targets.

## Quick start

This block is executed by `test/readmeExample.test.ts` (it reads the fenced block below), so it
cannot drift from the API. Inside this monorepo, import from `@game/engine` (the package root,
never from `src/`).

<!-- quick-start:begin -->

```js
import assert from 'node:assert/strict';
import {
  Mark,
  buildBoard,
  countSolutions,
  decodeCode,
  encodeCode,
  evaluate,
  generate,
  grade,
  solveLogically,
  toAscii,
} from '@game/engine';

// 1. Build a board from a share code (the 5×5 worked example of PLAN §3.3).
const decoded = decodeCode('AQUFEBEAGACANCFCNDIt');
assert(decoded.ok);
const board = buildBoard(decoded.value);
assert.equal(board.puzzle.size, 5);
assert.equal(board.puzzle.pieces.length, 14);
console.log(toAscii(board, { labels: true }));

// 2. Evaluate a position. Marks are indexed by piece id; the unique solution keeps B C E H K M N.
const marks = [...'01101001001011'].map((digit) => (digit === '1' ? Mark.KEPT : Mark.REMOVED));
const evaluation = evaluate(board, marks);
assert.equal(evaluation.solved, true);
assert.equal(evaluation.lines.every((line) => line.status === 'exact'), true);

// 3. Solve it the way a person would, and count its solutions.
const solved = solveLogically(board);
assert.equal(solved.status, 'solved');
assert.equal(solved.steps.length, 10);
assert.equal(countSolutions(board).count, 1);

// 4. Grade it: one pair-overlap step makes the example "medium".
const graded = grade(board);
assert.equal(graded.tier, 'medium');
assert.equal(graded.score, 15);
assert.equal(graded.techniqueCounts['pair-overlap'], 1);

// 5. Generate a puzzle. The same seed and params always give the same puzzle.
const result = generate('hello', { size: 6, tier: 'easy' });
assert(result.ok);
assert.equal(result.value.grade.tier, 'easy');
assert.equal(decodeCode(encodeCode(result.value.puzzle)).ok, true);
assert.deepEqual(generate('hello', { size: 6, tier: 'easy' }), result);
```

<!-- quick-start:end -->

## API reference

Everything below is exported from `src/index.ts` and nothing else is public. Every symbol has a
TSDoc comment (checked by `test/api.test.ts`); the links go to the source. Types are listed after
the functions of their group. `test/api.test.ts` snapshots the exported names, and
`test/readme.test.ts` fails when a runtime export is missing from this reference.

### Board

Types: `Piece`, `Puzzle`, `Board`, `Mark`, `Marks`, `Solution`, `Axis`, `LineRef`, `Tier`,
`Result`, `EngineError` ([`src/types.ts`](src/types.ts)).

- `Mark`: `{ UNKNOWN: 0, REMOVED: 1, KEPT: 2 }`, an `as const` object.
- `buildBoard(puzzle)`: derives line and piece indices (`lines`, `linePieces`, `lineWeights`,
  `pieceLines`, `cellPiece`); throws on an invalid puzzle ([`src/board.ts`](src/board.ts)).
- `validatePuzzle(input)`: checks shape, bounds, perfect tiling, canonical order, target range and
  equal row and column totals of untrusted data; returns `Result<Puzzle>`.
- `tilingFromCells(size, cellPiece)`: turns a row-major grid of piece labels into canonical
  pieces; each label must be a solid rectangle.
- `toAscii(board, options?)`: draws the board as text for debugging ([`src/ascii.ts`](src/ascii.ts));
  option type `AsciiOptions`.

### Rules

- `computeTargets(board, kept)`: the cells covered per row and column by a kept set
  ([`src/rules.ts`](src/rules.ts)).
- `evaluate(board, marks)`: per-line `LineEval` (`standing`, `kept`, `unknown`, `status`, `broken`)
  plus `solved`; types `Evaluation`, `LineEval`, `LineStatus`.
- `isSolved(board, marks)`: every line has `standing === target`.
- `findMistakes(board, marks, solution)`: ids of pieces marked contrary to the solution.

### History

([`src/history.ts`](src/history.ts)) Types: `Move`, `MoveBatch`, `History`.

- `emptyHistory()`: a history with nothing to undo or redo.
- `applyMove(marks, move)` and `applyBatch(marks, batch)`: return new marks; throw if a move's
  `from` does not match.
- `pushBatch(history, batch)`: records one user action and clears the redo stack.
- `resetBatch(marks)`: the batch that sets every decided piece back to `UNKNOWN`.
- `undo(marks, history)` and `redo(marks, history)`: `{ marks, history }`, or `null` when there is
  nothing to do.

### Navigation

([`src/navigation.ts`](src/navigation.ts)) Types: `Cell`, `NeighbourDirection`, `Neighbour`.

- `neighbourPiece(board, cell, direction)`: the piece a keyboard move reaches from a cell
  (`left`, `right`, `up`, `down`, or `rowStart`, `rowEnd`, `colStart`, `colEnd` for the edges), as
  `{ pieceId, cell }`, or `null` when the move leaves the grid or stays in the same piece. Arrows
  keep the cell's other coordinate, so a move there and back returns to the same piece.

### Solver

([`src/solver/`](src/solver)) Types: `TechniqueId`, `Step`, `LogicalResult`, `SolveOptions`,
`CountSolutionsOptions`, `CountSolutionsResult`.

- `solveLogically(board, options?)`: runs the human-style techniques to a fixpoint; returns
  `status` (`solved`, `stuck`, `contradiction`), the final `marks` and the `steps`.
- `nextStep(board, marks, options?)`: the first explainable step from a position, for hints.
- `countSolutions(board, limit = 2, options?)`: complete search that stops at `limit`; reports
  `exhausted: false` when the node limit was hit.

### Grading

([`src/grader.ts`](src/grader.ts), [`src/grading.ts`](src/grading.ts)) Types: `Grade`,
`GradeOptions`, `GradeStats`, `TierRule`.

- `grade(board, options?)`: solves logically and grades the step log.
- `gradeFromSteps(steps, status)`: grades a step log without a board.
- `LEVEL_WEIGHTS`: score weight per technique level (frozen).
- `TIER_RULES`: the ordered tier rules (frozen).

### Generation

([`src/generator/`](src/generator)) Types: `GenerateParams`, `GenerateHooks`, `Generated`,
`GenerateDebug`, `RejectionReason`, `SizeProfile`, `ShapeWeight`.

- `generate(seed, params, hooks?)`: a puzzle with exactly one solution that the logical solver
  finishes and that grades as the requested tier; `Result<Generated>` with error codes
  `BAD_PARAMS`, `GENERATION_FAILED` and `ABORTED`.
- `PROFILES`: the default size profile per tier.
- `OFFERED`: size → the tiers the app may offer (BP-21 calibration, `docs/calibration.md`).
- `isOffered(size, tier)`: true when `OFFERED` lists the tier for that size.
- `randomTiling(size, profile, rng)`: one random tiling; exported for calibration tools.

### RNG

([`src/rng.ts`](src/rng.ts)) Type: `Rng`.

- `createRng(seed)`: a deterministic generator; see [RNG specification](#rng-specification).

### Serialization

([`src/serialize/`](src/serialize)) Types: `PuzzleFile`, `PuzzleFileMeta`, `ParsedPuzzleFile`.

- `toPuzzleFile({ puzzle, solution?, meta? })` and `parsePuzzleFile(json)`: the versioned JSON
  file; `parsePuzzleFile` returns `Result<ParsedPuzzleFile>`.
- `MAX_PUZZLE_JSON_BYTES`: the size cap (65536) callers check before `JSON.parse`.
- `encodeCode(puzzle)` and `decodeCode(code)`: the compact share code.

### Daily

([`src/daily.ts`](src/daily.ts)) Types: `DailyParams`, `DailySlot`.

- `DAILY_EPOCH`: the date that is daily number 1 (`2026-12-07`, a Monday; OPEN-QUESTION Q9).
- `DAILY_SCHEDULE`: the size and tier per weekday (1 = Monday ... 7 = Sunday).
- `isIsoDate(value)`: strict `YYYY-MM-DD` for a real date from 2000 to 2199.
- `dailySeed(isoDate)`: `"daily:" + isoDate`.
- `dailyParams(isoDate)`: `GenerateParams` for that day plus its `weekday`.
- `dailyNumber(isoDate)`: days since `DAILY_EPOCH`, plus one.
- `weekdayOf(isoDate)`, `daysBetween(a, b)`, `addDays(isoDate, dayCount)`: calendar arithmetic
  with integer maths (no `Date`).

### Versions

([`src/version.ts`](src/version.ts)) `ENGINE_VERSION`, `GENERATOR_VERSION`, `FORMAT_VERSION`;
see [Versioning](#versioning).

## Puzzle JSON format v1

`format` is `"rect-count-puzzle"` and `formatVersion` is `1`. Pieces are
`[row, col, width, height]` tuples, in **canonical order**: sorted by `row * size + col` of the top-left
cell, which is also the piece id. `solution` is a `0`/`1` string in piece order (1 = kept) and is
optional. `meta` is optional and unknown keys are kept.

| Field | Type | Rules |
|---|---|---|
| `format` | string | exactly `"rect-count-puzzle"`, else `UNKNOWN_FORMAT` |
| `formatVersion` | integer | `1`; a newer version gives `UNSUPPORTED_VERSION` |
| `size` | integer | `3..15` |
| `pieces` | `[row, col, width, height][]` | in bounds, `1 ≤ width, height ≤ 4`, perfect tiling, canonical order; at most 225 (`TOO_MANY_PIECES`) |
| `rowTargets`, `colTargets` | integer[] | length `size`, each `0..size`, equal sums (`BAD_TARGETS`) |
| `solution` | string, optional | one `0`/`1` per piece, and it must produce exactly the targets (`BAD_SOLUTION`, `SOLUTION_MISMATCH`) |
| `meta` | object, optional | `id`, `generatorVersion`, `engineVersion`, `seed`, `tier`, `score`, `maxLevel`, `techniques`, `daily` (`BAD_META` on a wrong type) |

Uniqueness of the solution is **not** part of format validation; use `countSolutions`. Treat files
as untrusted: cap the text at 64 KB before parsing, never `eval`, and reject the keys `__proto__`,
`constructor` and `prototype`. Other error codes: `BAD_SHAPE`, `BAD_SIZE`, `PIECE_OUT_OF_BOUNDS`,
`OVERLAP`.

The worked example (verified by brute force: exactly one solution; this exact block is compared
with `test/fixtures/example5.json` by `test/readme.test.ts`):

<!-- example-json:begin -->

```json
{
  "format": "rect-count-puzzle",
  "formatVersion": 1,
  "size": 5,
  "pieces": [
    [0, 0, 1, 1],
    [0, 1, 2, 2],
    [0, 3, 1, 2],
    [0, 4, 1, 1],
    [1, 0, 1, 2],
    [1, 4, 1, 2],
    [2, 1, 1, 1],
    [2, 2, 1, 1],
    [2, 3, 1, 2],
    [3, 0, 3, 1],
    [3, 4, 1, 1],
    [4, 0, 1, 1],
    [4, 1, 3, 1],
    [4, 4, 1, 1]
  ],
  "rowTargets": [3, 4, 2, 1, 4],
  "colTargets": [2, 3, 4, 3, 2],
  "solution": "01101001001011",
  "meta": {
    "id": "AQUFEBEAGACANCFCNDIt",
    "generatorVersion": 1,
    "engineVersion": "0.1.0",
    "seed": null,
    "tier": "medium",
    "score": 15,
    "maxLevel": 3,
    "techniques": { "pair-overlap": 1, "line-saturation": 9 }
  }
}
```

<!-- example-json:end -->

The same puzzle as ASCII (pieces lettered A to N in canonical order; row targets on the left,
column targets on top; every target counts cells):

```
      2   3   4   3   2
    +---+---+---+---+---+
 3  | A | B     | C | D |
    +---+   +   +   +---+
 4  | E |       |   | F |
    +   +---+---+---+   +
 2  |   | G | H | I |   |
    +---+---+---+   +---+
 1  | J         |   | K |
    +---+---+---+---+---+
 4  | L | M         | N |
    +---+---+---+---+---+
```

The solution keeps B C E H K M N. Check row 1: B (2 wide) plus C (1) is 3 cells. Check column 3:
B (2 tall) plus H plus M is 4 cells.

## Share code v1

The binary layout below is base64url-encoded (alphabet `A-Z a-z 0-9 - _`) **without padding**. It
carries the targets, not the solution, so a code is not a spoiler. A code fully identifies a puzzle
and serves as its key for saved games.

```
byte 0      code version (1)
byte 1      N
bitstream   for each piece in canonical order: 4 bits = ((width - 1) << 2) | (height - 1)
            (the piece count is implicit: decoding reads "the next uncovered cell, in
            row-major order, is the top-left of the next piece")
            then 2N targets x 4 bits (rows, then columns)
            then zero-pad to a byte boundary; nibbles are packed most significant first
last byte   CRC-8 (polynomial 0x07, initial value 0x00, no reflection, no final xor)
            over all previous bytes
```

Test vector (the example above): the bytes `01 05 05 10 11 00 18 00 80 34 21 42 34 32 2d`
encode to **`AQUFEBEAGACANCFCNDIt`** (20 characters). Decoding rejects:
over 200 characters or characters outside the alphabet (`BAD_CODE_CHARS`, `BAD_CODE_LENGTH`), a
bad checksum (`BAD_CHECKSUM`), another code version (`UNSUPPORTED_VERSION`), a size outside
`3..15` (`BAD_SIZE`), pieces leaving the grid or overlapping (`PIECE_OUT_OF_BOUNDS`, `OVERLAP`),
data after the last target (`TRAILING_DATA`) and targets that fail validation
(`BAD_TARGETS`). Encoding throws `RangeError` for a piece side above 4 or a size above 15.

## RNG specification

A port must reproduce these outputs exactly. All arithmetic is on unsigned 32-bit integers
(`imul` is the low 32 bits of the product; `>>>` is a logical shift; `+` wraps at 2^32).

**Seeds.** A seed is 0 to 64 characters from `A-Z a-z 0-9 : _ . / # -`; anything else throws
`RangeError`. Characters are hashed by their UTF-16 code unit (`charCodeAt`), so no text encoder
is involved.

**1. Hash the seed with cyrb128** into four words `h1..h4`:

```
h1 = 1779033703   h2 = 3144134277   h3 = 1013904242   h4 = 2773480762
for each character code k of the seed, in order:
    h1 = h2 ^ imul(h1 ^ k, 597399067)
    h2 = h3 ^ imul(h2 ^ k, 2869860233)
    h3 = h4 ^ imul(h3 ^ k, 951274213)
    h4 = h1 ^ imul(h4 ^ k, 2716044179)      // uses the h1 just computed
after the loop (each line uses the values already updated above it):
    h1 = imul(h3 ^ (h1 >>> 18), 597399067)
    h2 = imul(h4 ^ (h2 >>> 22), 2869860233)
    h3 = imul(h1 ^ (h3 >>> 17), 951274213)
    h4 = imul(h2 ^ (h4 >>> 19), 2716044179)
    h1 = h1 ^ h2 ^ h3 ^ h4                  // h2, h3, h4 are the values just computed
    h2 = h2 ^ h1    h3 = h3 ^ h1    h4 = h4 ^ h1   // with the new h1
return (h1, h2, h3, h4) as unsigned 32-bit
```

**2. Run sfc32** with state `a, b, c, counter = h1, h2, h3, h4`. Each `nextU32()`:

```
t       = (a + b + counter) mod 2^32
counter = (counter + 1) mod 2^32
a       = b ^ (b >>> 9)
b       = (c + (c << 3)) mod 2^32
c       = rotateLeft32(c, 21)               // (c << 21) | (c >>> 11)
c       = (c + t) mod 2^32
return t
```

**3. Warm-up.** Discard the first 12 outputs. The first output a caller sees is output number 13.

**Derived operations**

- `int(n)` for `1 ≤ n ≤ 2^32`: `limit = 2^32 - (2^32 mod n)`; draw `v = nextU32()` until
  `v < limit`; return `v mod n`. Each rejected draw consumes one output. (Throws `RangeError` for
  any other `n`.)
- `pick(xs)`: `xs[int(len)]`; throws on an empty array.
- `weighted(xs)`: weights must be integers `≥ 0` with a total `> 0`. Draw `r = int(total)`, then walk
  the entries in order: return the item if `r < weight`, else subtract its weight from `r`. Zero
  weights are never chosen.
- `shuffle(xs)`: in-place Fisher-Yates **from the end**: for `i = len - 1` down to `1`:
  `j = int(i + 1)`; swap `xs[i]` and `xs[j]`. Returns the same array.
- `fork(label)`: a new, independent generator `createRng(seed + "/" + label)` (the label uses the
  seed alphabet; the derived seed may exceed 64 characters and is not length-checked). It does
  not consume anything from the parent. A fork of a fork uses the full accumulated string.

Reference values (checked against `src/rng.ts` by `test/readme.test.ts`; the full 16-output
goldens are in `test/golden/rng.test.ts`):

| Call | Result |
|---|---|
| `createRng("")`, first 4 `nextU32()` | `780688151, 1369530603, 4170761935, 2420727049` |
| `createRng("a")`, first 4 `nextU32()` | `2301971861, 3960794484, 1836260868, 3673899221` |
| `createRng("a")`, 6 x `int(10)` | `1, 4, 8, 1, 7, 6` |
| `createRng("a").shuffle([0,1,2,3,4,5,6,7])` | `[2, 7, 4, 6, 1, 0, 3, 5]` |
| `createRng("a")`, 6 x `weighted` over weights `x:1, y:3, z:0, w:2` | `w, x, x, w, w, w` |
| `createRng("a").fork("tiling#1")`, first 2 `nextU32()` | `2787573751, 4115089059` |

Rules that keep generation identical across platforms: integer-only maths; sort numbers with an
explicit `(a, b) => a - b`; never let output depend on object key or `Set` iteration order you do
not control.

## Techniques and grading

The logical solver tries techniques in registry order and applies the **first** step it finds,
scanning lines in ascending id. Notation: `need(L)` is a line's target minus the cells of its kept
pieces; `U(L)` its undecided pieces; `cap(L)` their total weight.

| Id | Level | Rule |
|---|---|---|
| `line-empty-full` | 1 | Target 0: remove every piece in the line. Target N: keep every piece. |
| `line-saturation` | 1 | `need = 0`: remove all of `U(L)`. `need = cap`: keep all of `U(L)`. A piece with weight above `need` is removed. |
| `line-fit` | 2 | Single-line subset sum: remove a piece that is in no subset of `U(L)` whose weights add up to `need`; keep a piece that is in every such subset. |
| `pair-subset` | 2 | Parallel lines A, B with `U(A)` within `U(B)`: the pieces in `U(B) \ U(A)` must cover exactly `need(B) - need(A)` cells; apply `line-fit` to that difference. |
| `pair-overlap` | 3 | Two-line window over weighted groups (A only, B only, shared); decide a group when every feasible split makes it none or all. |
| `triple-window` | 4 | The same window reasoning over three lines. |
| `band-sum` | 4 | Experimental, **off by default** (OPEN-QUESTION Q16). Uses the sum of targets over a band of consecutive lines. |
| `contradiction` | 5 | Assume a value for one piece, propagate with levels up to 3; if a line breaks, the opposite value is proved. Depth 1 only. **Off by default**; `grade` enables it only with `allowContradiction`. |

Registry order: `line-empty-full`, `line-saturation`, `line-fit`, `pair-subset`, `pair-overlap`,
`triple-window`, `band-sum`, `contradiction`. The order is part of the generator's output. No
technique may rely on uniqueness ("otherwise there would be two solutions") or on trial and error
deeper than `contradiction`. Every step is explainable: `Step.lines` names its premises,
`Step.decisions` what it proves and `Step.detail` the numbers.

**Grading** (PLAN §3.8, tables in [`src/grading.ts`](src/grading.ts)). `score` is the sum over
steps of the weight of the step's level; `H(k)` is the number of steps with level `k` or higher;
`maxLevel` is the hardest level used (0 with no steps).

| Level | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Weight | 1 | 3 | 6 | 12 | 25 |

| Tier | Rule (first match, from the top) |
|---|---|
| `expert` | `maxLevel = 5`, or `maxLevel = 4` with `H(4) ≥ 2` |
| `hard` | `maxLevel = 4` with `H(4) = 1`, or `maxLevel = 3` with `H(3) ≥ 2` |
| `medium` | `maxLevel = 2`, or `maxLevel = 3` with `H(3) = 1` |
| `easy` | `maxLevel ≤ 1` |
| `unrated` | the solver did not finish (`stuck` or `contradiction`); never published |

The example puzzle's log has 10 steps (score 9 x 1 + 6 = 15, one level-3 step, so `medium`): three
`line-saturation` steps (row 4 removes J, column 3 keeps B, H and M, column 2 removes G), then one
`pair-overlap` step on rows 2 and 3 (keep C, remove I), then six more `line-saturation` steps.

## Versioning

| Constant | Meaning | Bump when |
|---|---|---|
| `ENGINE_VERSION` | semver of the package (`src/version.ts`, kept equal to `package.json`) | the package is released |
| `GENERATOR_VERSION` | integer; `generate(seed, params)` output | **any** change that can alter generated puzzles |
| `FORMAT_VERSION` | integer; puzzle JSON and share code | a breaking format change only |

- **Bump `GENERATOR_VERSION`** for any change to the RNG, tiling, size profiles, keep ratio,
  repair, the technique set or order, grading weights or thresholds, the offered size and tier
  combinations, or the daily schedule and score bands. Then regenerate the goldens with
  `pnpm --filter @game/engine golden:update` (only through the `generator-version-bump` skill) and
  add an entry to [`CHANGELOG.md`](../../CHANGELOG.md). Until you do, the golden tests in
  [`test/golden/generate.test.ts`](test/golden/generate.test.ts) fail with "Generator output
  changed".
- **`FORMAT_VERSION`** changes only for breaking JSON or code changes. Decoders must keep reading
  every format version ever published.
- Daily files record the `generatorVersion` that made them and are never regenerated.

## Porting checklist

A new platform or language port is correct when it:

1. Reproduces the RNG outputs in [`test/golden/rng.test.ts`](test/golden/rng.test.ts) (and the
   table above) for seeds `""`, `"a"` and `"daily:2026-01-01"`.
2. Reproduces every entry of [`test/golden/generate.json`](test/golden/generate.json): same seed
   and params give the same share code, solution and grade
   ([`generate.test.ts`](test/golden/generate.test.ts), cases in `generateCases.ts`). The same file
   runs in Chromium, WebKit and Firefox with `pnpm --filter @game/engine test:browser`.
3. Reproduces the daily goldens in [`test/golden/daily.test.ts`](test/golden/daily.test.ts) (14
   consecutive dates: share code and grade score), including the weekday and date arithmetic. The
   app generates each daily from its date, so every port must make the same puzzle for a date.
4. Encodes and decodes the share-code test vector above, and parses the example JSON.
5. Solves, counts and grades the worked example as in this README (10 steps, one solution,
   `medium`, score 15), and agrees on the fixtures in `test/fixtures/techniques/`.
6. Passes its version of the solver soundness property test: every deduction agrees with **all**
   solutions on random small boards.

## Credits

> Balloons is based on **Tilepaint**, a logic puzzle published by Nikoli Co., Ltd., with original puzzles and presentation. Learn the original: https://www.nikoli.co.jp/en/puzzles/tilepaint/.
> Balloons is not affiliated with or endorsed by Nikoli.
> Balloons was also inspired by a December 2026 puzzle from **Puzzled Pint**: https://puzzledpint.org/.
