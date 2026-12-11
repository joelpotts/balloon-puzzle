# Balloons: Development Plan

> Audience: the engineer or coding agent who will build the engine, the CLI and the Vue web app.
> Status: proposal. Decisions marked **[DECISION]** are the recommended defaults. Items in §11 need product sign-off; build with the defaults until someone answers them.
>
> **Credit:** Balloons is a variant of **Tilepaint**, a logic puzzle published by **Nikoli Co., Ltd.** Rules of the original: <https://www.nikoli.co.jp/en/puzzles/tilepaint/>. See §13 for how Balloons differs and for the attribution the product must carry.

---

## 0. TL;DR

- **Lineage:** a variant of Nikoli's **Tilepaint** (credited in §13). The core idea is the same: a tile is one indivisible unit whose state affects several line counts at once, and, as in Tilepaint, each clue counts **cells**. We change two things: tiles are rectangles, and there is exactly one clue per full row and column.
- **Monorepo** (pnpm workspaces): `packages/engine` (pure TS, zero runtime deps), `packages/cli` (Node), `apps/web` (Vue 3 + Vite + Pinia).
- **Model:** each piece ("balloon") is a 0/1 variable (kept = 1). Each row or column is a weighted exact-sum constraint: *the number of the line's cells covered by kept pieces equals the clue.* A kept piece adds its **width** to every row it crosses and its **height** to every column it crosses. Everything (rules, solver, grader) is built on that.
- **Solver:** a human-style logical solver (5 technique levels, all built on weighted line sums) plus a complete DFS solver that counts solutions up to 2.
- **Generator:** a seeded random rectangle tiling, then a random kept set, then the clues. It rejects or repairs until the solution is unique, then grades and retries until it hits the requested tier.
- **No guessing:** every published puzzle can be solved without trial and error. The only "what-if" technique is a depth-1 contradiction check, allowed at **Expert** only.
- **Daily puzzle:** **generated on the player's device from the date** (option a; changed from pre-generated files on 2026-12-10, §7.1). The same date, weekday schedule and `GENERATOR_VERSION` give every device the same puzzle. "Today" is the player's **local** date. The daily is the home page.
- **Win condition:** the set of not-popped pieces satisfies every clue. Marking pieces as kept is optional.

---

## 1. Architecture overview

```mermaid
flowchart LR
  subgraph engine["packages/engine (pure TS, no deps)"]
    T[types] --> R[rules]
    RNG[rng] --> G[generator]
    R --> S[solver: logical + complete]
    S --> GR[grader]
    G --> S
    G --> GR
    SER[serialize: JSON + code]
    D[daily: seed + schedule]
    H[history]
    A[ascii render]
  end
  CLI["packages/cli (Node)"] --> engine
  WEB["apps/web (Vue 3)"] --> engine
  WORKER["apps/web Web Worker"] --> engine
  WEB -- postMessage --> WORKER
```

Dependency rules, enforced in CI:

| Package | May depend on | Must not use |
|---|---|---|
| `engine` | nothing at runtime (dev: vitest, fast-check, typescript) | Vue, DOM, `window`, `localStorage`, `Math.random`, `Date.now`, `node:*`, `TextEncoder`, `Intl` |
| `cli` | `engine`, `node:*` built-ins | any third-party runtime deps (use `node:util` `parseArgs`) |
| `web` | `engine`, `vue`, `vue-router`, `pinia` | importing engine internals (use the public `index.ts` only) |

How the rules are enforced:
- `packages/engine/tsconfig.json`: `"lib": ["ES2022"]`, `"types": []`. With no DOM and no Node typings, any use of `window`, `document` or `process` fails to compile.
- ESLint `no-restricted-globals` / `no-restricted-properties` in the engine for `Math.random`, `Date`, `Intl`, `crypto`, `setTimeout`.
- `engine/package.json` has no `dependencies` key, and a CI check asserts this.
- ESLint `no-restricted-imports` in `web` and `cli`: only `@game/engine` is allowed, not `@game/engine/src/...`.

### Repository layout

```
/
├─ package.json              # workspace scripts: build, test, lint, typecheck
├─ pnpm-workspace.yaml
├─ tsconfig.base.json        # strict: true, noUncheckedIndexedAccess, exactOptionalPropertyTypes
├─ vitest.config.ts         # test.projects: ['packages/*', 'apps/*'] (Vitest 5 has no workspace file)
├─ packages/
│  ├─ engine/
│  │  ├─ src/
│  │  │  ├─ index.ts           # the ONLY public entry; re-exports the documented API
│  │  │  ├─ types.ts
│  │  │  ├─ version.ts         # ENGINE_VERSION, GENERATOR_VERSION, FORMAT_VERSION
│  │  │  ├─ rng.ts
│  │  │  ├─ board.ts           # buildBoard(): line<->piece indices, validation
│  │  │  ├─ rules.ts           # computeClues, evaluate, isSolved
│  │  │  ├─ history.ts         # pure undo/redo helpers
│  │  │  ├─ solver/
│  │  │  │  ├─ logical.ts      # step loop
│  │  │  │  ├─ techniques/     # one file per technique
│  │  │  │  └─ complete.ts     # DFS solution counter
│  │  │  ├─ grader.ts
│  │  │  ├─ generator/
│  │  │  │  ├─ tiling.ts
│  │  │  │  ├─ profiles.ts     # size-mix profiles per tier
│  │  │  │  └─ generate.ts
│  │  │  ├─ serialize/
│  │  │  │  ├─ json.ts
│  │  │  │  └─ shareCode.ts    # compact share code (+ base64url, crc8; hand-written)
│  │  │  ├─ daily.ts
│  │  │  └─ ascii.ts
│  │  └─ test/                 # unit, property, golden, fixtures/
│  └─ cli/
│     └─ src/{main.ts, commands/*.ts, io.ts, exitCodes.ts}
└─ apps/
   └─ web/
      └─ src/ (see §6)
```

Package names: `@game/engine`, `@game/cli`, `@game/web`. They are deliberately neutral (see open question Q11). The CLI binary is `balloons`.

---

## 2. Domain model and terminology

The engine never says "balloon" or "pop". Mapping:

| Engine term | Balloons theme term | Meaning |
|---|---|---|
| piece | balloon | axis-aligned rectangle of cells |
| line | row / column | one of the 2N constraints |
| target | clue | required number of the line's **cells** covered by standing pieces |
| weight | — | cells of one piece inside one line: its `width` in each row it crosses, its `height` in each column |
| `REMOVED` | popped | piece is eliminated |
| `KEPT` | marked as kept | player asserts the piece stays |
| `UNKNOWN` | undecided | no decision yet; **counts as standing** |
| standing | unpopped | `UNKNOWN` or `KEPT` |

**Key structural facts** (use them in the solver and mention them in the docs):
1. A piece touches row `r` iff `row ≤ r < row + height`, and column `c` iff `col ≤ c < col + width`. Its **weight** `w(p, L)` in a line it touches is `width` for a row and `height` for a column; for example a 3×1 (3 wide) counts 3 in its row and 1 in each of its three columns, and a 2×2 counts 2 in each of its two rows and two columns.
2. **A row and a column share at most one piece**: the one covering their intersection cell. Two rectangles that both touch row r and column c must both contain (r,c). That piece adds its width to the row and its height to the column. Two **parallel** lines that share a piece always give it the same weight (its width in both rows, or its height in both columns). So interesting multi-line interactions are mostly between **parallel** lines, especially adjacent ones that share tall or wide pieces.
3. Two different pieces can never touch exactly the same set of lines. Rectangles with the same row span and column span would overlap. So there are no trivially interchangeable twins. Ambiguity instead comes from "swap cycles" of pieces with equal weights, e.g. 1×1s at (r1,c1),(r2,c2) vs (r1,c2),(r2,c1).
4. Clues range over `0..N` (cells). N ≤ 15 fits in 4 bits. A clue of `N` means every piece in the line stays, and the pieces of a line always cover exactly `N` cells.
5. Σ row clues = Σ column clues = the number of standing cells. Targets that break this have no solution (a cheap check in `validatePuzzle`).

---

## 3. Engine design

### 3.1 Core types

Use plain objects and arrays only, so everything is JSON-serializable. Use no classes in the public API and no TS `enum` (use `as const` objects; they port cleanly and work with `erasableSyntaxOnly`).

```ts
// types.ts
export const Mark = { UNKNOWN: 0, REMOVED: 1, KEPT: 2 } as const;
export type Mark = (typeof Mark)[keyof typeof Mark];

export interface Piece {
  id: number;      // == index in Puzzle.pieces; canonical order = row-major by top-left cell
  row: number; col: number;   // top-left, 0-based
  width: number; height: number;
}

export interface Puzzle {
  size: number;               // N (grid is N×N), 3..15 accepted, 5..12 generated
  pieces: Piece[];            // canonical order (see above), a perfect tiling
  rowTargets: number[];       // length N
  colTargets: number[];       // length N
}

export type Solution = boolean[];   // kept[pieceId]
export type Marks = Mark[];         // player/solver state, indexed by pieceId

export type Axis = 'row' | 'col';
export interface LineRef { axis: Axis; index: number }   // 0-based

export type Tier = 'easy' | 'medium' | 'hard' | 'expert';

export interface Board {        // Puzzle + derived indices; build once, reuse everywhere
  puzzle: Puzzle;
  lines: LineRef[];             // rows 0..N-1 then cols 0..N-1 (line id = position)
  linePieces: number[][];       // line id -> piece ids (ascending)
  lineWeights: number[][];      // line id -> weight (cells) of each piece in linePieces, same order
  pieceLines: number[][];       // piece id -> line ids (ascending)
  cellPiece: number[];          // r*N+c -> piece id
}

export type Result<T, E = EngineError> = { ok: true; value: T } | { ok: false; error: E };
export interface EngineError { code: string; message: string; path?: string }
```

### 3.2 Public API (`index.ts`)

Everything is a pure function unless noted. "Pure" means it has no side effects and its output depends only on its inputs. The `Rng` object is the only stateful value.

```ts
// versions
export const ENGINE_VERSION: string;      // semver of the package
export const GENERATOR_VERSION: number;   // bump when generate(seed, params) output changes
export const FORMAT_VERSION: number;      // puzzle JSON / code format

// board & validation
export function buildBoard(p: Puzzle): Board;                         // throws on invalid; use validatePuzzle first for untrusted input
export function validatePuzzle(p: unknown): Result<Puzzle>;           // shape, bounds, perfect tiling, canonical order, targets in range, Σ rows = Σ cols
export function tilingFromCells(size: number, cellPiece: number[]): Result<Piece[]>;

// rules
export function computeTargets(b: Board, kept: Solution): { rows: number[]; cols: number[] };  // cells covered per line
export interface LineEval {   // every count is in cells, not pieces
  line: LineRef; target: number;
  standing: number;   // cells covered by UNKNOWN + KEPT pieces
  kept: number; unknown: number;
  status: 'under' | 'exact' | 'over';   // standing < / = / > target
  broken: boolean;    // provably wrong: kept > target or standing < target
}
export function evaluate(b: Board, marks: Marks): { lines: LineEval[]; solved: boolean };
export function isSolved(b: Board, marks: Marks): boolean;            // every line: standing === target
export function findMistakes(b: Board, marks: Marks, solution: Solution): number[]; // piece ids marked contrary to solution

// moves & history (pure; the app holds the arrays)
export interface Move { piece: number; from: Mark; to: Mark }
export type MoveBatch = Move[];                                       // one user action (click, reset, drag stroke)
export interface History { past: MoveBatch[]; future: MoveBatch[] }
export function applyMove(marks: Marks, m: Move): Marks;              // returns new array
export function applyBatch(marks: Marks, b: MoveBatch): Marks;
export function pushBatch(h: History, b: MoveBatch): History;         // clears future
export function resetBatch(marks: Marks): MoveBatch;
export function undo(marks: Marks, h: History): { marks: Marks; history: History } | null;
export function redo(marks: Marks, h: History): { marks: Marks; history: History } | null;

// navigation (keyboard moves between pieces; shared by the web app and `balloons play`)
export function neighbourPiece(b: Board, cell: Cell, dir: NeighbourDirection): { pieceId: number; cell: Cell } | null;

// solver
export type TechniqueId = 'line-empty-full' | 'line-saturation' | 'line-fit' | 'pair-subset'
  | 'pair-overlap' | 'triple-window' | 'band-sum' | 'contradiction';
export interface Step {
  technique: TechniqueId; level: number;
  lines: number[];                                  // line ids used as premises
  assumption?: { piece: number; value: Mark };      // contradiction only
  decisions: { piece: number; value: Mark }[];      // what this step proves
  detail: Record<string, number | number[]>;        // numbers needed to explain (needs, bounds…)
}
export interface LogicalResult {
  status: 'solved' | 'stuck' | 'contradiction';
  marks: Marks; steps: Step[];
}
export interface SolveOptions { maxLevel?: number; enabled?: TechniqueId[]; startMarks?: Marks; stepLimit?: number }
export function solveLogically(b: Board, opts?: SolveOptions): LogicalResult;
export function nextStep(b: Board, marks: Marks, opts?: SolveOptions): Step | null;     // hints
export function countSolutions(b: Board, limit?: number /* default 2 */):
  { count: number; solutions: Solution[]; exhausted: boolean };

// grading
export interface Grade {
  tier: Tier | 'unrated'; score: number; maxLevel: number;
  techniqueCounts: Partial<Record<TechniqueId, number>>; steps: number;
}
export function grade(b: Board, opts?: { allowContradiction?: boolean; enableBandSum?: boolean }): Grade;

// generation
export interface GenerateParams {
  size: number; tier: Tier;
  minScore?: number; maxScore?: number;   // score band inside a tier (used by daily)
  profile?: SizeProfile;                  // override the tier's default
  maxAttempts?: number;                   // default 2000
}
export interface Generated { puzzle: Puzzle; solution: Solution; grade: Grade; attempts: number; seed: string; generatorVersion: number }
export function generate(seed: string, params: GenerateParams,
  hooks?: { shouldAbort?: () => boolean; onProgress?: (attempt: number) => void }): Result<Generated>;

// rng
export interface Rng { nextU32(): number; int(maxExclusive: number): number; pick<T>(xs: readonly T[]): T;
  weighted<T>(xs: readonly { item: T; weight: number }[]): T; shuffle<T>(xs: T[]): T[]; fork(label: string): Rng }
export function createRng(seed: string): Rng;

// serialization
export interface PuzzleFile { /* see §3.3 */ }
export function toPuzzleFile(g: Generated | { puzzle: Puzzle; solution?: Solution; grade?: Grade }, meta?: object): PuzzleFile;
export function parsePuzzleFile(json: unknown): Result<{ puzzle: Puzzle; solution?: Solution; file: PuzzleFile }>;
export function encodeCode(p: Puzzle): string;
export function decodeCode(code: string): Result<Puzzle>;

// daily
export function dailySeed(isoDate: string): string;                  // "daily:2026-12-09"
export function dailyParams(isoDate: string): GenerateParams & { weekday: number };
export function dailyNumber(isoDate: string): number;                 // days since DAILY_EPOCH + 1

// debug
export function toAscii(b: Board, opts?: { labels?: boolean; marks?: Marks; solution?: Solution }): string;
```

Conventions:
- Engine data is **0-based**. The CLI and UI display **1-based** ("row 4").
- Throw only on programmer error (e.g. a malformed `Board`). Return `Result` for anything driven by user or untrusted input.
- Every public function has a TSDoc comment. `packages/engine/README.md` documents the API and the format, and is the porting reference. It also carries the Tilepaint/Nikoli credit (§13.3).

### 3.3 Puzzle file format (versioned JSON)

`pieces` uses `[row, col, width, height]` tuples for compactness. `solution` is a `0/1` string in piece order (1 = kept). The tuples must be in canonical order (sorted by `row*N+col` of the top-left cell); the validator rejects any other order.

Worked example, verified by brute force: **exactly one solution**.

```json
{
  "format": "rect-count-puzzle",
  "formatVersion": 1,
  "size": 5,
  "pieces": [
    [0,0,1,1], [0,1,2,2], [0,3,1,2], [0,4,1,1], [1,0,1,2], [1,4,1,2], [2,1,1,1],
    [2,2,1,1], [2,3,1,2], [3,0,3,1], [3,4,1,1], [4,0,1,1], [4,1,3,1], [4,4,1,1]
  ],
  "rowTargets": [3,4,2,1,4],
  "colTargets": [2,3,4,3,2],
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

The same puzzle in ASCII (pieces lettered A–N in canonical order; row targets on the left, column targets on top; each target counts **cells**):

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

Solution: keep **B C E H K M N**, pop A D F G I J L. Check row 1: B (2 wide) + C (1) = 3 cells. Check column 3: B (2 tall) + H + M = 4 cells. This 5×5 grades **Medium**, not Easy: it needs one pair-overlap deduction (§4). That illustrates the point that difficulty does not depend on size.

(The rule changed on 2026-12-09 from counting pieces to counting cells. Under cell counting the earlier example tiling had a unique solution for **every** kept set and always graded easy, which is why this example is new.)

Validation rules (`validatePuzzle` / `parsePuzzleFile`):
- Σ rowTargets = Σ colTargets (both count the standing cells); otherwise `BAD_TARGETS`.
- `format` and `formatVersion` are recognised. Unknown *future* versions return an error with code `UNSUPPORTED_VERSION`.
- `3 ≤ size ≤ 15`. Every piece lies in bounds with `1 ≤ w,h ≤ 4` (format limit). Pieces cover each cell exactly once and are in canonical order.
- Targets are integers in `0..N` with array length N.
- `solution`, if present, has length = piece count, is all `0/1`, and `computeTargets(solution)` equals the targets.
- Uniqueness is **not** part of format validation. It is a separate check (`validate` command / `countSolutions`).
- Treat input as **untrusted**: cap the JSON size (64 KB) and the piece count (≤ 225), and never `eval`.

### 3.4 Compact share code (format v1)

This is the binary layout, base64url-encoded without padding. It carries the **targets, not the solution**, so a code is not a spoiler. The receiver solves it locally, which takes milliseconds.

```
byte 0      : code version (1)
byte 1      : N
bitstream   : for each piece in canonical order: 4 bits = ((w-1) << 2) | (h-1)
              (piece count is implicit: decode by "next uncovered cell is the top-left")
              then 2N targets × 4 bits (rows then cols)
              zero-pad to a byte boundary
last byte   : CRC-8 (poly 0x07, init 0x00) over all previous bytes
```

Test vector (the example above):
bytes `01 05 05 10 11 00 18 00 80 34 21 42 34 32 2d` → code **`AQUFEBEAGACANCFCNDIt`** (20 chars).
Size: a typical 10×10 with about 45 pieces gives (2 + 23 + 10 + 1) bytes ≈ 48 chars. The worst case, a 12×12 of all 1×1s, is about 112 chars.

URL: `https://<host>/#/p/AQUFEBEAGACANCFCNDIt`.
A code fully identifies a puzzle, so it also serves as the **puzzle key** for saved games.

### 3.5 RNG

**[DECISION] `sfc32` seeded by `cyrb128` string hashing.** Both use only 32-bit integer ops (`Math.imul`, `>>>`, `|0`). Each is about 20 lines, needs no floating point, and ports to any language with uint32. Alternatives: xoshiro128** is equally good, mulberry32 has a weaker period, and PCG32 needs 64-bit multiply, which is awkward in JS.

Rules that keep generation bit-identical across platforms:
- `int(n)` uses **rejection sampling** on `nextU32()` (no modulo bias, no floats).
- `weighted()` uses integer weights only.
- `shuffle()` is Fisher–Yates with `int()`.
- `fork(label)` derives an independent stream as `createRng(parentSeed + "/" + label)`. Use it for sub-tasks such as `tiling#17` so that changing one part doesn't reshuffle everything.
- Never use `Math.random`, `Date`, `Object.keys` on objects with numeric-like keys (ordering traps), `Set` iteration order derived from non-deterministic sources, or `sort` with inconsistent comparators. Always sort numbers with an explicit `(a,b)=>a-b`.
- Seed strings are restricted to `[A-Za-z0-9:_./#-]{0,64}` (`#` is needed for `--count` seeds and generator forks). Hash char codes directly, so no UTF-8 encoder is needed.
- A golden test locks in the first 16 outputs for seeds `""`, `"a"` and `"daily:2026-01-01"`.

### 3.6 Solver

#### Constraint model
Each line `L` has `need(L) = target(L) − Σ_{kept p} w(p, L)` (cells still to cover), an unknown set `U(L)`, and `cap(L) = Σ_{p ∈ U(L)} w(p, L)` (cells the undecided pieces could still cover). A line is consistent iff `need(L)` is the weight sum of some subset of `U(L)`; in particular `0 ≤ need(L) ≤ cap(L)`. The subset-sum check is tiny (weights ≤ 4, need ≤ 15; a bitset DP). Every technique below is a **weighted count**: pieces that touch the same lines of a window *with the same weights* are interchangeable for those lines, so we reason about how many in each group are kept, not which ones.

#### Logical solver loop (human-style, used for grading and hints)
```
marks = startMarks ?? all UNKNOWN
loop:
  if any line inconsistent -> return contradiction
  if no UNKNOWN left       -> return solved
  for level = 1..maxLevel:
    for technique in TECHNIQUES[level] (fixed order):
      step = technique.find(board, marks)  // first hit in canonical line order
      if step: apply step.decisions; steps.push(step); continue loop  // restart at level 1
  return stuck
```
Always restarting from the cheapest technique makes the step log match how a person solves: use the easy move whenever one exists. The grade is therefore "the hardest thing you were forced to do", not "whatever the solver tried first". Every iteration is deterministic (fixed technique order, canonical line and piece order), which matters for golden tests and consistent hints.

#### Generalised "window" reasoning (the core idea)
Pick a set W of k lines (k = 1, 2, 3). Partition their unknown pieces into **groups by signature**: the vector of the piece's weights in the lines of W (0 where it doesn't touch the line). With `s_g` = group size, `w_g(L)` = the group's weight in line L and `x_g ∈ [0, s_g]` = how many of that group are kept, the constraints are `Σ_g x_g · w_g(L) = need(L)` for every L in W. Enumerate the feasible vectors `x` (still tiny: a window holds at most a few dozen pieces, in a handful of groups). If some group has `x_g = 0` in every feasible vector, pop the whole group. If it has `x_g = s_g` in every one, keep the whole group.
- k = 1 gives saturation and line-fit (single-line subset sum).
- k = 2 gives pair subset and overlap.
- k = 3 gives the triple window.

One routine with a `k` parameter implements three technique levels, and its correctness is easy to test (§8).

Candidate selection: for k = 2, consider only line pairs that share ≥ 1 unknown piece. For k = 3, consider only connected triples, where the share-graph restricted to the triple is connected. If the product `Π (s_g+1)` exceeds 10^5, skip the window (it never happens for N ≤ 12 in practice; log it).

#### Complete solver (`countSolutions`)
DFS with propagation, stopping after `limit` solutions (default 2):
- Propagation is level-1 only (saturation, including popping pieces too big for `need`, to a fixpoint) using incremental per-line `need/cap` counters in cells. Undo uses a trail stack, so the search never copies arrays.
- Branching variable: among lines with unknowns, take the one with the smallest `min(need, cap−need)` (most constrained) and its lowest-id unknown piece. Try `REMOVED` first, then `KEPT`. The order doesn't change correctness, only speed, but keep it fixed for determinism.
- Returns `exhausted: false` if a node limit (default 2,000,000) is hit, so the caller can treat it as "unknown" rather than looping forever (protects against hostile imported codes).

### 3.7 Generator

```
generate(seed, params):
  rng = createRng(seed)
  profile = params.profile ?? PROFILES[params.tier]
  for attempt in 1..maxAttempts:
    if hooks.shouldAbort?.() -> error ABORTED
    t = rng.fork("attempt#" + attempt)
    pieces   = randomTiling(N, profile, t.fork("tiling"))
    solution = randomKeptSet(pieces, profile.keepRatio, t.fork("keep"))
    targets  = computeTargets(...)
    board    = buildBoard(...)
    for repair in 0..profile.maxRepairs:              // default 6
      cs = countSolutions(board, 2)
      if cs.count == 1: break
      (board, solution) = repairByMerge(board, solution, cs.solutions, t.fork("repair#"+repair))
      if repair failed: next attempt
    if not unique: continue
    g = grade(board, { allowContradiction: params.tier == 'expert' })
    if g.tier == params.tier and score within [minScore, maxScore]:
      return ok({ puzzle, solution, grade: g, attempts: attempt, ... })
  return error GENERATION_FAILED
```

**Random tiling** (`randomTiling`): scan the cells row-major. At each first uncovered cell (which is necessarily a top-left corner), take the profile's shapes that fit (in bounds, all cells free), pick one by weight, and place it. 1×1 always fits, so the scan always terminates. Shapes are listed with both orientations, e.g. `1×3` and `3×1` separately, so the profile can bias orientation. The output is already in canonical order.

**Size-mix profiles** (initial values, to be calibrated with `balloons stats`, §5). Weights are integers per (w×h), symmetric unless noted:

| Profile | 1×1 | 1×2 | 1×3 | 1×4 | 2×2 | 2×3 | 3×3 | 2×4 | keepRatio |
|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 6 | 3 | 1 | 2 | 1 | 0 | 0 | 50–65 % |
| medium | 3 | 6 | 4 | 2 | 3 | 2 | 0 | 0 | 45–60 % |
| hard | 2 | 5 | 4 | 2 | 4 | 3 | 1 | 1 | 45–55 % |
| expert | 2 | 4 | 4 | 3 | 4 | 4 | 1 | 2 | 45–55 % |

**Calibrated (BP-21, generator v2):** the table above is the starting point only. Calibration found the opposite trend under cell counting: easy now uses the biggest pieces and hard/expert mostly 1×1 and 1×2 (see `docs/calibration.md` and `PROFILES`). Which size×tier combinations the app offers is in `OFFERED` (5×5 hard and expert are not).

Rationale (initial): many 1×1s cause swap-cycle ambiguity (more uniqueness failures). Larger pieces touch more lines, which creates interaction (harder deductions). Extreme keep ratios create 0 and full lines, which are easy starts. `keepRatio` is drawn per attempt from the range.

**Cell counting makes clues more informative.** A clue now also says *which sizes* can stay, so uniqueness is common and many puzzles fall to level-1 steps (on the earlier example tiling, every one of the 1,024 kept sets was unique and easy). Expect easy and medium to be plentiful and hard/expert to need tuning: pieces with **equal weights** in shared lines (many 1×1s, 1×2s and 2×1s) create the ambiguity that harder tiers need. The profile table is a starting point for `balloons stats` (BP-21), not a result.

**Repair by merge**: given the intended solution S1 and a second solution S2, let `D` be the pieces where they differ. Pick one (rng) and try merging it with an orthogonal neighbour whose union is a rectangle within the profile's max side and area. The merged piece takes a random state, and the targets are recomputed. This kills the swap cycle and costs much less than a full restart. If no merge is possible, the attempt fails.

**Why grade after uniqueness:** `countSolutions` is cheap and rejects most bad candidates. `grade` (the logical solver) is costlier, so it runs only on unique puzzles. A unique puzzle that the logical solver can't finish (`unrated`) is **rejected**, because it would need guessing.

### 3.8 Difficulty grading

Each step has a technique **level** and a **weight**. The tier is decided mainly by the hardest level used, adjusted by how often hard steps occur, so that one lucky hard step doesn't promote an otherwise easy puzzle.

| Level | Weight |
|---|---|
| 1 | 1 |
| 2 | 3 |
| 3 | 6 |
| 4 | 12 |
| 5 | 25 |

`score = Σ weight(step.level)`. `H(k)` = number of steps with level ≥ k.

| Tier | Rule (initial, to calibrate) |
|---|---|
| **easy** | maxLevel = 1 |
| **medium** | maxLevel = 2, **or** maxLevel = 3 with H(3) = 1 |
| **hard** | maxLevel = 3 with H(3) ≥ 2, **or** maxLevel = 4 with H(4) = 1 |
| **expert** | maxLevel = 4 with H(4) ≥ 2, **or** maxLevel = 5 (contradiction) |
| unrated | logical solver stuck → never published |

The **score** gives bands inside a tier (Sunday uses "Expert, upper band", §7). All thresholds live in one `grading.ts` config table, so calibration changes don't touch code. Changing the table changes the generator output, so it **bumps `GENERATOR_VERSION`**.

### 3.9 Hints
`nextStep(board, marksFromPlayer)` with one important rule, implemented in the app's hint flow:
1. If `findMistakes` returns anything, the hint is "There is a mistake", with an option to reveal it. Logic built on a wrong state is misleading.
2. Otherwise, run `nextStep` with `startMarks` = player marks, where `UNKNOWN` = undecided and player `KEPT` marks are treated as facts.
3. The step comes back as structured data. **The app turns it into text** using theme vocabulary (e.g. `pair-overlap` + `detail` gives "Row 3 has room for only 1 more square from these 2 balloons, so row 2 still needs this one"), and highlights `step.lines` and `step.decisions`.

### 3.10 Performance targets

Reference: Node 22+ on an Apple-M-class laptop. Phones are assumed 3–5× slower. All targets are **verified with `balloons stats`** before the generator milestone is called done.

| Operation | Target |
|---|---|
| `buildBoard` + `evaluate` (12×12) | < 0.2 ms (runs on every click) |
| `solveLogically` 10×10 | < 20 ms |
| `countSolutions` 12×12 unique | p95 < 50 ms |
| `generate` 6×6 easy | p50 < 30 ms, p95 < 200 ms |
| `generate` 8×8 medium | p50 < 100 ms, p95 < 500 ms |
| `generate` **10×10 hard** | **p50 < 300 ms, p95 < 1.5 s** |
| `generate` 12×12 expert | p50 < 2 s, p95 < 8 s (show progress plus cancel in the UI) |
| Success rate within `maxAttempts` | ≥ 99.9 % for every size×tier the UI offers |

A size×tier combination that misses its target is **removed from the UI picker**; don't ship slow generation. For example, 5×5 expert may be practically impossible.

---

## 4. Deduction techniques (ordered by difficulty)

Notation: `w(p, L)` = cells of piece p in line L; `need(L)` = target − cells of kept pieces; `U(L)` = undecided pieces in L; `cap(L)` = their total weight. "Pop" = REMOVED, "keep" = KEPT.

| # | ID | Lvl | Rule | Human phrasing |
|---|---|---|---|---|
| T1 | `line-empty-full` | 1 | Initial state: target 0 → pop all; target N (the whole line) → keep all. | "Row 3 shows 0: everything in it goes." |
| T2 | `line-saturation` | 1 | `need = 0` → pop all of U(L); `need = cap` → keep all of U(L); any p in U(L) with `w(p, L) > need` → pop p (it doesn't fit). (T1 is the special case with no prior decisions; it has its own ID so that Easy puzzles can be characterised.) | "Row 4 needs 1 square and this balloon covers 3 of its squares: pop it." |
| T2b | `line-fit` | 2 | Single-line subset sum (§3.6 window, k = 1): pop a piece that is in **no** subset of U(L) whose weights add up to `need(L)`; keep a piece that is in **every** such subset. | "Row 2 needs 3 more squares from balloons covering 2, 2 and 1: any way to make 3 uses the 1-square balloon, so it stays." |
| T3 | `pair-subset` | 2 | Parallel lines A, B with U(A) ⊆ U(B) (a shared piece has the same weight in both, §2): the pieces in `U(B)\U(A)` must cover exactly `need(B) − need(A)` cells. Apply line-fit to that difference (all popped if it is 0, all kept if it equals their weight). | "Everything left in row 2 is also in row 3, and row 3 needs two more squares than row 2, so the extra 2-square balloon stays." |
| T4 | `pair-overlap` | 3 | General two-line window (§3.6, k = 2) over weighted groups (A-only, B-only, shared). Deduce when every feasible split pins a group to none or all. | Example step 4 (§3.3): "Row 3 needs 1 more square from E, F and I, so at most one of E, F stays. Row 2 needs 2 more from C, E and F, so C must stay and exactly one of E, F stays. That fills row 3, so I goes." |
| T5 | `triple-window` | 4 | Three-line window (k = 3), e.g. two rows bridged by a column, or three adjacent rows sharing tall pieces. | "Taking rows 3–5 together…" |
| T6 | `band-sum` | 4 | *Experimental, off by default.* For a band of consecutive rows (or columns) `[a..b]`: Σ targets = Σ_{kept p} (cells of p inside the band). The whole-board band gives Σ row targets = Σ column targets = cells of kept pieces. Use it like a weighted window over the band. | "The rows add up to 11, but…" |
| T7 | `contradiction` | 5 | **Expert only.** For an unknown piece p and value v: assume p = v and propagate with levels ≤ 3 until fixpoint. If some line becomes inconsistent, p = ¬v. Depth 1 only (no nested assumptions). Record the chain length in `detail`. | "If this one stayed, column 4 would end up with too many." |

Ruled out: **trial and error deeper than T7**, and **uniqueness-based reasoning** ("it must be X, otherwise there'd be two solutions"). Such puzzles are rejected. Reasons: hints must always be explainable, and "guess" puzzles feel unfair on a phone with no pencil marks.

Levels: `line-fit` is level 2 and is tried before `pair-subset` (registry order T1, T2, line-fit, T3, T4, T5, T6, T7).

**Example puzzle solve log** (§3.3; canonical order; checked with a reference script and brute force; score 9×1 + 6 = 15, max level 3 with H(3) = 1, so **medium**):
1. T2 row 4 → pop J (row 4 needs 1 cell; J covers 3 of them)
2. T2 col 3 → keep B, H, M (need 4 = B's 2 + H's 1 + M's 1)
3. T2 col 2 → pop G (B and M already cover its 3 cells)
4. T4 rows 2+3 → keep C, pop I
5. T2 row 1 → pop A, D
6. T2 row 4 → keep K
7. T2 col 5 → pop F
8. T2 row 2 → keep E
9. T2 col 1 → pop L
10. T2 row 5 → keep N

**Finding more techniques later:** log every `stuck` state the T1–T5 solver hits on unique puzzles (`balloons stats --dump-stuck`), inspect them by hand, and write a candidate technique as a window variant or a band. A new technique must pass the soundness property test (§8) and must be **added at the end of its level**, which bumps `GENERATOR_VERSION`.

---

## 5. CLI design (`packages/cli`, binary `balloons`)

- Argument parsing uses `node:util` `parseArgs`, with no deps.
- **stdout** carries data only. Diagnostics and progress go to **stderr**.
- `--format json` output is stable and versioned (`"cliOutputVersion": 1`).
- Input: a file path, `-` for stdin, or `--code <code>`.

| Exit code | Meaning |
|---|---|
| 0 | success |
| 1 | unexpected internal error |
| 2 | usage error (bad flags) |
| 3 | invalid input (malformed JSON/code, bad tiling, bad targets) |
| 4 | puzzle valid but **not unique** (or no solution) |
| 5 | generation failed (attempts or time exhausted) |
| 6 | (`validate` only) solution field contradicts targets |

### Commands

```
balloons generate --size <n> --difficulty <easy|medium|hard|expert>
                  [--seed <s>] [--count <k>] [--format json|jsonl|code|ascii]
                  [--min-score n] [--max-score n] [--max-attempts n] [--out <dir>]
balloons solve    <file|-> | --code <c>  [--format json|text] [--steps]
balloons grade    <file|-> | --code <c>  [--format json|text]
balloons validate <file|-> | --code <c>  [--format json|text]
balloons daily    --date <YYYY-MM-DD> | --from <d> --to <d>  [--out <dir>] [--force] [--format json|ascii]
balloons stats    --size <n> --difficulty <t> --samples <k> [--seed <s>] [--format text|json]
                  [--dump-stuck <dir>] [--profile <file.json>] [--min-score n] [--max-score n] [--max-attempts n]   # calibration and bench
balloons encode   <file|->            # JSON -> code
balloons decode   <code>              # code -> JSON
balloons play     <file> | --code <c> | --size <n> --difficulty <t> [--seed <s>]   # optional, milestone M8; needs a TTY, so no stdin input
```

Without `--seed`, `generate` uses a random seed from `node:crypto` (in the CLI, not the engine) and **prints it** so the output is reproducible. With `--count k`, the seeds are `<seed>#1 … <seed>#k`.

### Example invocations

The sample outputs below have the **right shape** but are illustrative: the real seed→puzzle mapping only exists once the generator is built. The example puzzle from §3.3 is reused.

```console
$ balloons generate --size 5 --difficulty medium --seed demo --format ascii
seed: demo  generator: v1  tier: medium  score: 15  attempts: 12
      2   3   4   3   2
    +---+---+---+---+---+
 3  |   |       |   |   |
    +---+   +   +   +---+
 4  |   |       |   |   |
    +   +---+---+---+   +
 2  |   |   |   |   |   |
    +---+---+---+   +---+
 1  |           |   |   |
    +---+---+---+---+---+
 4  |   |           |   |
    +---+---+---+---+---+
code: AQUFEBEAGACANCFCNDIt
```

```console
$ balloons generate --size 8 --difficulty medium --seed s --count 3 --format code
AQh...   # one code per line
AQh...
AQh...
```

```console
$ balloons solve --code AQUFEBEAGACANCFCNDIt --format text --steps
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
$ echo $?
0
```

```console
$ balloons grade puzzle.json --format json
{"cliOutputVersion":1,"tier":"medium","score":15,"maxLevel":3,"steps":10,
 "techniqueCounts":{"line-saturation":9,"pair-overlap":1}}
```

```console
$ balloons validate broken.json --format json
{"cliOutputVersion":1,"valid":false,"error":{"code":"NOT_UNIQUE","message":"2+ solutions"},
 "solutionCount":2}
$ echo $?
4
```

```console
$ balloons daily --from 2027-01-01 --to 2027-03-31 --out ./dailies
2027-01-01 Fri  9x9 hard    score 41  ok (812 ms)
...
wrote 90 files, skipped 0 existing, generatorVersion 1
```

```console
$ balloons stats --size 10 --difficulty hard --samples 500 --seed bench
tier hit rate: 100.0% (500/500)
attempts:  p50 4   p95 19   max 61
time:      p50 210 ms  p95 1.1 s  max 3.4 s
uniqueness first-try: 31%   repaired: 22%   rejected unrated: 3%
score:     p10 24  p50 33  p90 52
technique use (% of puzzles): saturation 100, line-fit 64, subset 41, overlap 100, triple 18
```

`daily` never overwrites an existing file unless given `--force`, and `--force` refuses dates ≤ today (see §7).

---

## 6. Vue app design (`apps/web`)

Stack: Vue 3 `<script setup lang="ts">`, Vite, **Pinia** (small, devtools, a clear place for persisted state), **vue-router** with **hash history** (works on any static host without rewrite rules). No UI library; plain CSS with custom properties, which the theme layer needs anyway.

### 6.1 Routes
| Route | View |
|---|---|
| `#/` | PlayView: **today's daily** (the home page) |
| `#/daily` | redirects to `#/` (old links and share text keep working) |
| `#/daily/:date` | PlayView: a past daily, from `DAILY_EPOCH` to today (archive) |
| `#/new` | NewPuzzleView: the puzzle generator (new puzzle, continue, open a code) |
| `#/p/:code` | PlayView (shared or generated puzzle) |
| `#/stats` | StatsView (streaks, history) |
| `#/help` | HelpView (rules + interactive 4×4 tutorial + credits) |
| `#/settings` | SettingsView |

A freshly generated puzzle navigates to `#/p/<code>`, so every free-play puzzle is shareable by URL with no extra work.

### 6.2 Component tree
```
App
├─ UpdateBanner (new version ready: Reload)
├─ TopBar (logo + title link home, main nav; theme is chosen in Settings)
├─ NewPuzzleView (#/new)
│  ├─ ContinueCard         (last unfinished free-play game)
│  ├─ NewPuzzlePanel
│  │  ├─ SizePicker        (5..12, only combinations that meet perf targets)
│  │  └─ DifficultyPicker  (easy/medium/hard/expert)
│  └─ ImportCodeField      (paste code or URL)
├─ PlayView (#/ today's daily, #/daily/:date, #/p/:code)
│  ├─ PlayHeader           (Daily #n / Puzzle label, h1 date or size, Timer pill, share puzzle)
│  ├─ PlayChips            (size · difficulty chip, "+" on harder-half days; daily streak chip)
│  ├─ DailyHeading         (label, date, chip while the daily is made or failed; none when not started)
│  ├─ DailyCreating / DailyFailed / DailyNotStarted  (in-page states; failed has the reason, Try again, random puzzle)
│  ├─ FirstRunCard         (first visit only: "Start tutorial" links to #/help#tutorial; "Not now" dismisses)
│  ├─ InstallReminder      (home route `#/` only, above a playable board: one compact row: "Play offline: install it", then Install (when the browser offered the prompt) or "How?" (opens the per-browser instruction sentence under the row), then a close button named "Not now"; held back while FirstRunCard shows; hidden when installed or dismissed)
│  ├─ AnalysisNote         (several, no or unverified solutions)
│  ├─ BoardView            (CSS grid, N+1 × N+1 incl. clue gutters)
│  │  ├─ ClueCell ×2N      (target, status icon, delta; aria-live summary. With clue progress off: a tick button, §6.5)
│  │  └─ PieceView ×P      (button; delegates rendering to theme.PieceSkin)
│  ├─ StatusLine           (aria-hidden copy of the latest announcement)
│  ├─ PlayControls         (tool row "Tap to" [Pop|Keep]; Undo, Redo, Reset, Check, Hint; "Start over?" dialog)
│  ├─ play/HintSheet       (bottom sheet: title, explanation, one main action; text from hints/hintSheetText.ts)
│  ├─ GeneratingOverlay    (modal: spinner after 150 ms, Cancel; New puzzle and the tutorial only. Dailies use DailyCreating)
│  ├─ UiToast              (Copied!, Link copied!, Check results)
│  ├─ WinSheet             (modal sheet after a win: time, hints, checks, meta line; dailies add streak and this-week strip; share and next actions)
│  └─ SolvedBar            (replaces PlayControls once solved: time, streak, share, New puzzle)
├─ StatsView               (streak, max streak, solve-time per weekday, calendar)
├─ HelpView                (h1 "How to play", in-page chips that scroll and focus without touching the route)
│  ├─ TutorialBoard        (interactive 4×4, original puzzle; segmented progress, per-input instructions)
│  ├─ RulesSection         (six numbered rules in our own wording, never copied from Nikoli; clue legend drawn with ClueCell)
│  ├─ KeyboardSection      (collapsed `<details>` holding ShortcutList)
│  ├─ CreditsSection       (Tilepaint / Nikoli attribution, §13.3)
│  └─ AboutSection         (AI-assistance note, §13.4)
└─ SettingsView            (top to bottom: title; Theme `ThemeChoice` with per-theme piece previews and the theme's words; Board card with Grid lines, "{Piece} borders" and "Clue progress" switches and a live `BoardPreview` (tutorial 4×4, locked, inert, `aria-hidden`); "Tapping a {piece}" input mode; Reduce motion (Like device / On / Off); Sound and timer switches; Install the app card (hidden when the app already runs installed; section 6.13); Your data with the Clear all data confirm)
```

### 6.3 State (Pinia stores)

- **`useGameStore`**:
  - Fields: `board`, `marks`, `history`, `elapsedMs`, `timerRunning`, `source` (`{kind:'daily',date}` | `{kind:'code',code}`), `solution` (computed by the worker on load), `hintsUsed`, `checksUsed`, `completedAt`, `lineTicks` (sorted ids of the lines the player ticked by hand, §6.5).
  - Getters: `evaluation = evaluate(board, marks)` (recomputed on change, cheap) and `solved`.
  - Actions: `load`, `act(piece, action)`, `undo`, `redo`, `reset`, `check`, `hint`, `toggleLineTick(lineId)`. Ticks are the player's own notes: not in the undo history, cleared by `reset`, ignored once solved. The tutorial store never uses them.
  - Every mutation goes through engine functions (`applyBatch`, `pushBatch`, …). The store adds no game logic.
- **`useDailyStore`**: the `results` map from date to `DailyResult`, and getters `currentStreak`, `maxStreak`, `todayResult`.
- **`useSettingsStore`**: `themeId`, `inputMode` (`'tool' | 'cycle'`), `sound`, `reducedMotion` (`'system'|'on'|'off'`), `showTimer`, `showGrid` (default `true`), `pieceOutlines` (default `false`; both are passed to every `BoardView`), `clueProgress` (default `true`; whether clues show how far a line is from its number, §6.5; `PlayView` passes it to `BoardView` as `showClueProgress`, the tutorial board always shows progress), plus `lastSize` and `lastTier`. Fields added after the first release are optional in saved settings and get their defaults; a corrupt value makes the whole saved object fall back to the defaults, and loading never throws.

**Win:** when `isSolved` becomes true, stop the timer, set `completedAt`, record the daily result if relevant, and play the theme's win animation. **Reset** is pushed to the history as one compound entry so that it can be undone. The engine history works in batches (`MoveBatch`), so one reset or one drag-paint stroke undoes in one step.

### 6.4 Input

**[DECISION] Use a two-action model instead of a 3-state cycle.** Cycling makes popping a balloon by mistake easy, and "pop" is the dominant action.
- **Mouse:** a left-click applies the current **tool**, as a tap does, and a right-click (or Ctrl-click) applies the other action. With the default Pop tool, left-click toggles popped (undecided ↔ popped; kept → popped) and right-click toggles the kept mark (undecided ↔ kept; popped → kept); choosing Keep swaps the two. The tutorial board passes no tool, so there left-click always pops and right-click keeps, as its instructions say.
- **Touch:** tap applies the current **tool** (Pop / Mark toggle in the toolbar, big hit area). Long-press (400 ms) applies the other action. Use `touch-action: manipulation` and suppress the context menu on the board.
- The **cycle** mode from the brief is available in Settings for players who prefer it.
- **Keyboard** (board uses a roving tabindex: one tab stop, then arrow keys):
  - Arrows move a *cursor cell*. Focus goes to the piece covering that cell; moving off a large piece jumps to the neighbouring piece in that direction.
  - `Space` / `Enter` toggles pop; `K` or `.` toggles the kept mark; `Backspace` / `Delete` sets undecided.
  - `Ctrl/Cmd+Z` undoes; `Ctrl/Cmd+Shift+Z` or `Ctrl+Y` redoes; `H` gives a hint; `C` runs the check; `R` resets (with confirmation).
  - `Home` / `End` / `PgUp` / `PgDn` jump within the row or column.
- *Polish milestone:* drag-painting (press and drag applies the same action to every piece crossed), as in Picross apps.

### 6.5 Clue display
Each clue shows the target number plus a status that **does not rely on colour**. Status compares the **cells** covered by standing pieces (undecided + kept) with the target. Badges count cells, not balloons, so say "squares" in screen-reader text.

| Status | Visual | SR text |
|---|---|---|
| over | paper box with an ink border; target with a small "−2" tag (squares too many) | "Row 3: needs 4 squares, 6 standing, 2 too many" |
| exact | **inverted**: ink fill, paper text; target with a "✓" tag | "Row 3: needs 4 squares, satisfied" |
| under | warning hatch (`--hatch-warning`); target with a "+1" tag | "Row 3: needs 4 squares, only 3 standing, too many popped" |
| broken-by-marks (kept cells > target) | warning hatch; target with a "!" tag | "…kept balloons already cover too many squares" |
| part of a hint | any of the above plus a 3 px highlight ring and a 2 px ink ring | "…, part of the hint" |

The tags are `clueBadge` (the Help legend reuses it); the spoken labels are `clueLabel` and don't depend on the tag.

**Clue progress off (Settings → Board → Clue progress, for a harder game).** `BoardView`'s `showClueProgress` is false on the play screen. The tutorial board always shows progress, since it teaches with the tags.
- Each clue shows **only its target** in a plain box: no tag, no status class, colour or hatching. A hint still highlights its lines.
- Each clue is a toggle `<button aria-pressed>` that the player presses to **tick** the line by hand. A ticked clue shows a "✓" under the number and the ink fill (the "exact" look), so ticked and not ticked differ without colour. Pressing again unticks.
- SR text is `plainClueLabel`: "Row 3: needs 4 squares", plus ", ticked" when ticked, plus ", part of the hint" when highlighted. It never says how the line stands.
- **Keyboard:** the clue buttons are one roving-tabindex group, a single tab stop after the board's pieces (the clues come after the pieces in the DOM). Arrow keys (Right/Down next, Left/Up previous), Home and End move between clues in DOM order (rows, then columns); Space and Enter toggle.
- **Announcements** (`moveAnnouncement`, `historyAnnouncement`) leave out line statuses, so they say just "Popped." and screen-reader players get the same difficulty. The status line and the desktop status card show announcements, so they follow.
- When the board is locked (solved) the clue buttons are disabled. The win is detected from the marks as always. Hints and Check are unchanged: they are explicit help.
- Ticks are kept in `useGameStore.lineTicks` and saved (§6.7), and stay if the setting is turned back on (they are just not shown while progress is on).

### 6.6 Engine access and the Web Worker
- **Main thread (synchronous):** `buildBoard`, `evaluate`, `applyMove`, history, `encodeCode`/`decodeCode`, `findMistakes`, `nextStep`. All are sub-millisecond to a few ms.
- **Worker** (`src/engine/engine.worker.ts`, Vite `new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' })`): `generate` (free play **and the daily**: `generate(dailySeed(date), dailyParams(date))`), `countSolutions` + `solveLogically` for imported codes, and `grade`.
- **Protocol:** a hand-written typed RPC (about 40 lines, no comlink). Requests look like `{ id, op, args }` and replies like `{ id, ok, value | error }`.
- **Cancel** = `worker.terminate()` plus a lazy re-spawn. This is the simplest reliable cancellation; `shouldAbort` is used only by the CLI.
- Wrap it in a composable `useEngineWorker()` that returns promise-based methods.
- **Loading a code:** decode → validate → worker `countSolutions(limit 2)`. If the puzzle is not unique, show a banner ("This puzzle has more than one solution; any valid one counts"); play still works because the win condition is clue-based. Store the solution only if it is unique.

### 6.7 Persistence (localStorage, versioned)

| Key | Content |
|---|---|
| `bp:v1:settings` | settings object |
| `bp:v1:game:<puzzleKey>` | `{ marks: string /* "0120…" */, history, elapsedMs, hintsUsed, checksUsed, completedAt?, savedAt, lineTicks?: number[] /* sorted line ids ticked by hand */ }` |
| `bp:v1:games-index` | LRU list of puzzleKeys (keep 30; evict oldest *completed* first) |
| `bp:v1:daily` | `{ [date]: { solved, timeMs, hintsUsed, checksUsed, completedOnDay: boolean, number } }` |
| `bp:v1:install-reminder-dismissed` | `true` once the player taps "Not now" on the install reminder (section 6.13) |

- `puzzleKey` = `daily-YYYY-MM-DD` or the share code.
- A daily save also stores the puzzle's share code. When a save exists, the app resumes that puzzle instead of generating again, so a generator update during the day never swaps the puzzle under a player.
- `lineTicks` is optional. A save without it loads with no ticks; a value that is not a list of valid line ids is ignored (no ticks) and the rest of the save still loads.
- Save is debounced (300 ms) after each move, and also on `visibilitychange: hidden` and `pagehide`.
- A `storage.ts` adapter handles JSON parse failures (fall back to defaults, never crash), quota errors (evict from the LRU, then retry once), and schema migration (a `bp:schema` number plus a migrations array).
- Timer: count only while the tab is visible and the game is unsolved. Persist `elapsedMs`, not timestamps.
- **Privacy:** no PII, no backend, no analytics, no cookies. localStorage holds only functional game state the user requested, so no consent banner is needed. Settings includes a "Clear all data" button.

### 6.8 Theming

A theme is a plain object plus one component. Neither the engine nor the core components mention balloons.

```ts
export interface Theme {
  id: string;                       // 'balloons'
  name: string;
  strings: {                        // vocabulary; also feeds hint text and help
    piece: string; pieces: string;  // 'balloon' / 'balloons'
    remove: string; removed: string;// 'pop' / 'popped'
    keep: string; kept: string;
    appTitle: string;
  };
  tokens: Record<string, string>;   // CSS custom properties: --color-accent, --board-bg, --piece-radius … (§6.12)
  PieceSkin: Component;             // props: { width, height, state: Mark, paletteIndex, outlined }; draws the body only
  palette: string[];                // decorative fill colours, picked by pieceId % n (not state-bearing)
  removeAnimationMs: number;
  sounds?: { remove?: string; keep?: string; win?: string };   // URLs of self-hosted assets
  shareGlyphs: { solved: string; unsolved: string; hint: string }; // '🎈', '⬜', '💡'
}
```

- `ThemeProvider` uses `provide`/`inject`, applies `tokens` to `:root`, and registers the theme. Themes live in `src/themes/<id>/` and are lazy-loaded (`import()`).
- **The skin draws only the body.** `PieceView` (core) draws every state overlay the same way in every theme:
  - **Kept:** a pin badge (ink circle, paper pin) in the top-right corner; the skin adds a striped body with a 3 px ink border.
  - **Removed:** a dashed muted outline plus a "burst" glyph; the skin plays its remove animation, then draws nothing.
  - **Mistake:** a dark diagonal hatch and an ✕ badge in the top-left corner.
  - **Hint:** the step's `decisions` get a thick ink ring inside a highlight ring ("this one"); the other standing pieces in its lines get a dotted ink outline ("involved"); the hinted lines get a diagonal band under the pieces.
  - **Keyboard focus:** a 3 px `--color-focus` ring outside the piece.
- **Balloons skin:** a rounded pill (`--color-accent`) with a shine; removing it bursts (scale up 1.1, then 0 with 6 confetti shards). Bubble wrap: a round light-blue bubble with an ink border that presses flat. Plain: a grey square with a 3 px radius. Shape, pattern and border differ by state, not just colour.
- `prefers-reduced-motion` (or the setting) replaces the animation with a 120 ms fade.
- Sound: Web Audio API, off by default, loaded only after first interaction. Assets must be licensed (open question).
- **Proving the seam:** M8 ships a second minimal theme (e.g. "bubble wrap": rounded squares, "press"/"pressed") behind a settings toggle. If adding it needs any change outside `src/themes/`, the seam is broken.

### 6.9 Layout and accessibility
- Board size is `--cell: max( 24px, min( W / (N + 0.9), (W − L) / N, H / (N + 0.9), (H − L) / N, 58px ) )`, where W and H are the width and height available to the board's cells and `L = 20px` is the lane minimum (`--lane-min`). The clue lane is `max(0.9 × cell, L)`. The board sits on a `UiCard` (6 px padding on phones, 14 px on desktop); the play screen passes the available height in as `--board-avail-h`.
- **Cells are never under 24 px, on every board size.** This is WCAG 2.2 target size (2.5.8), a project requirement (user decision, BP-46). A board that does not fit keeps 24 px cells and the **page scrolls vertically**; it never scrolls sideways at 360 px wide and up (a 12×12 at 360 px gets cells of 24.2 px). On a 360×640 phone that means a 10×10 (about 25 px cells) and a 12×12 scroll a little; an 8×8 at 390×844 fits without scrolling.
- **Compact clues:** when a clue's grid track is under 32 px in either direction (container query in `ClueCell`), its box uses a 1 px margin, a 1 px ink border, a 10 px target and a 9 px tag with a line height of 0.8, so a stacked pair (about 15 px) fits the 22 px lane. Larger cells keep the 2 px border and the 11 px and 10 px text of the design. `L = 20px` is a guard: with 24 px cells the lane is 21.6 px.
- **Play screen height (BP-46):** the first screen is as tall as the viewport below the top bar (`useRemainingHeight`). Header, chips, board and controls share it, and the controls sit at the bottom. The board's area is a CSS size container (`container-type: size`) and sets `--board-avail-h: calc(100cqh - <status line>)`, so the cell size comes from the height really left. Its `min-height` keeps 24 px cells, and below that the page scrolls.
- **Play screen on desktop (BP-50):** from 1024 px wide (`(min-width: 64rem)`, read in JS by `useIsDesktop` and in no CSS media query, so markup and layout always agree) the play screen is two columns. The board card is on the left, with cells up to 58 px. The cell size takes its height from `100dvh - var(--chrome-h)` and its width from `--board-avail-w` (the page minus the 22.5 rem right column and the gap). The right column holds, top to bottom: the meta line ("Daily #4 · 8×8 · Medium+ · 1-day streak") and the weekday-and-date `h1`, with the timer and a text "Share puzzle" button; a status card; the tool row ("Click to", help text); the action row (text buttons with `kbd` key caps, ⌘ on Apple platforms and Ctrl elsewhere); the hint card when a hint is open; and a "Keyboard shortcuts ?" link to `#/help#keys`. The status card shows "Focused: {piece label}" while a piece has keyboard focus (`:focus-visible`), otherwise the last announcement, and is `aria-hidden` (a visible copy of what the live region and the focused button already say). It stays empty while the hint card is open, because the card says it. Toasts stay at the bottom centre. Below 1024 px the BP-46 phone layout is unchanged.
- Pieces are usually larger than one cell, and the tool toggle plus long-press makes precise taps less necessary. The daily is capped at 10×10 (§7), and free play up to 12×12 shows a note that a bigger screen is recommended.
- Target **WCAG 2.2 AA**:
  - Contrast ≥ 4.5:1 for text and ≥ 3:1 for state graphics.
  - States are distinguishable in grayscale (pattern, dot or dash).
  - The palette is tested with Okabe–Ito / CVD simulation.
  - Visible focus ring (`:focus-visible`, 3 px, `--color-focus`, 3 px offset; §6.12).
- **Screen reader:**
  - The board is `role="application"` with an `aria-roledescription` of "puzzle board" and instructions in `aria-describedby`.
  - Each PieceView is a `<button>` with a label like "Balloon, 2 wide by 1 tall, rows 1, columns 1 to 2, undecided".
  - A polite live region announces the effect of each move: "Popped. Row 1: satisfied. Column 2: pop 1 more." (just "Popped." with clue progress off, §6.5)
  - ClueCells carry full `aria-label`s (§6.5).
  - The win is announced through the live region and moves focus to the dialog.
- All controls are reachable by keyboard and nothing depends on hover alone.

### 6.10 Sharing
- **Puzzle:** a "Share puzzle" button copies `location.origin + '/#/p/' + code`. It uses `navigator.share` when available, with clipboard as the fallback.
- **Daily result:** spoiler-free text built from the theme's `shareGlyphs`:
  ```
  Balloons #42 · Thu 10 Dec 2026
  Hard 8×8 ✅ 4:32  💡0
  Week: 🎈🎈🎈🎈⬜⬜⬜
  https://<host>/#/daily
  ```
  The week row shows which days Mon–Sun the player solved on the day. It contains no board information, which keeps it spoiler-free.

### 6.11 Security and privacy by design
- Codes, JSON and URL params are untrusted: length caps, `Result`-based parsing, and a worker node limit (§3.6). Never render user strings with `v-html`.
- No third-party scripts, CDNs or web fonts. Self-host fonts or use system fonts; remote Google Fonts would leak visitor IPs, which is a GDPR issue.
- Ship a strict CSP via `<meta http-equiv>` or host headers: `default-src 'self'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'` (the inline style is for CSS variables; drop it if not needed).

### 6.12 Visual design
The look is "neobrutal": flat colour, thick ink outlines and hard offset shadows that vanish when pressed. The design lives in the "Balloons UI redesign" artifact and `docs/ui-redesign-brief.md`; this section is the part the code relies on. Tokens are in `apps/web/src/styles/tokens.css`.

**Core tokens** never change by theme:

| Token | Value | Use |
|---|---|---|
| `--color-ground` | `#D7F3E3` (mint) | page background |
| `--color-ink` | `#141414` | text, outlines, hard shadows, the "exact" clue |
| `--color-paper` | `#FFFFFF` | cards, the board, controls |
| `--color-highlight` | `#FFD43B` | hints, the current page, warnings, selected options |
| `--color-highlight-soft` | `#FFE88F` | second stripe of warning hatching |
| `--color-muted` | `#6B6B6B` | removed pieces, no-puzzle days |
| `--color-focus` | `#2B59FF` | keyboard focus ring only |
| `--border` | `2px solid var(--color-ink)` | |
| `--radius-control` / `--radius-card` / `--radius-dialog` | `10px` / `12px` / `14px` | |
| `--shadow-control` / `--shadow-card` / `--shadow-dialog` | `3px 3px 0 ink` / `4px 4px 0 ink` / `5px 5px 0 ink` | hard offset shadows (`--shadow-control-hover` is 5 px) |
| `--scrim` | 50 % ink | modal backdrop |
| `--hatch-warning` | 135° stripes of highlight and highlight-soft, 4 px each | clues that are under target or have too many kept squares |

**Theme tokens** are applied to `:root` by `ThemeProvider` from `Theme.tokens`. `--color-accent` (main actions, pieces) is one of them: Balloons `#FF4F8B`, Bubble wrap `#7C83FF`, Plain `#858585`. Each accent must give ink text at least 4.5:1 and, as an outline on paper, at least 3:1 (`accentContrast.test.ts`). Balloons' pink on ink is 5.9:1 and on paper 3.1:1. The focus ring has a 3 px offset, so it sits against the ground or paper and not against the accent. It is 4.5:1 on mint and 5.3:1 on paper, but only 1.7:1 on pink if it were ever drawn directly on it. A pale accent that passes 3:1 against the ring cannot also pass 3:1 as an outline on paper, so the offset is the rule.

**Type:** Space Grotesk, **self-hosted** as a variable `woff2` in `apps/web/public/fonts/` (licence: SIL OFL 1.1, recorded in `fonts/LICENSES.md` and in `licenses.txt`), loaded with `font-display: swap` and a `system-ui` fallback. The font is never loaded from Google or any other host (§6.11); the CSP is unchanged. Scale: 52 (win title), 32 (page title), 22 (section), 17 (body, line height 1.45), 13 bold caps with 0.08em tracking (labels). Numbers that change use tabular figures.

**Rules:** components use tokens only; a unit test (`noHardCodedColours.test.ts`) fails on any hex, `rgb()`, `hsl()` or named colour in a `.vue` or `.css` file outside `src/themes/` and `tokens.css`. Hover and press movement is removed by `prefers-reduced-motion` and by the Reduced motion setting (`composables/useMotionReduced`). The shared basics are in `src/components/ui/` and listed in the `ui-components` skill catalogue; a dev-only gallery at `#/dev/components` (not in production builds) shows them all.

### 6.13 PWA: installing the app

The app is installable (BP-37): `manifest.webmanifest` (name, 192 and 512 px icons plus a maskable one, `start_url`, `display: standalone`) and a hand-written service worker with a `fetch` handler. An E2E test asks Chromium for its installability errors and expects none.

`src/pwa/installPrompt.ts` holds the install state, shared by every caller:
- `initInstallPrompt()` runs from `main.ts` before the first render, because Chromium can fire `beforeinstallprompt` before Settings is ever opened. It calls `preventDefault()` on the event (no browser mini-infobar) and keeps it; `appinstalled` marks the app installed.
- `useInstallPrompt()` returns `canPrompt` (an event is held and the app is not installed), `isInstalled` (`matchMedia('(display-mode: standalone)')` or iOS `navigator.standalone`), `helpKind` and `promptInstall()`. `promptInstall()` calls `prompt()`, awaits `userChoice` and drops the event whatever the outcome (an event can be used once).
- The browser features are injectable and it never throws where `matchMedia` or `navigator` is missing.
- `pickInstallHelp()` picks the manual sentence from the user agent (iPhone/iPad, including iPadOS posing as a Mac; Safari on macOS; anything else). A user agent is acceptable here: a wrong guess only shows a less helpful sentence.

Two places offer the install, both hidden when the app is installed:
- **Settings, "Install the app"** (directly above "Your data"): Install button when `canPrompt`, otherwise the instruction sentence.
- **Home page reminder** (`InstallReminder`, `#/` only): shows above a playable board, never together with the first-run card (it waits until that card is dismissed, or the next visit), and never in the daily's creating, failed or not-started states. "Not now" hides it for good (`bp:v1:install-reminder-dismissed`). It is one row so it costs the board little height on phones. The same layout is used on desktop, in the right column.

---

## 7. Daily puzzle design

### 7.1 Decision: **(a) generate on the device from the date** (changed 2026-12-10)
The first plan pre-generated dailies with the CLI into static JSON files (option b). On 2026-12-10 the product owner chose in-device generation instead: no build step, no files to host, and every daily works offline. The trade-offs and how we handle them:

| Concern | (a) device, date-seeded (chosen) | How we handle it |
|---|---|---|
| Same puzzle for everyone | only when every device runs the same `GENERATOR_VERSION` | determinism rules (integer RNG, explicit sorts), golden tests in Node and three browsers, daily goldens (§8) |
| Generator change in a new release | changes **past and future** dailies once a player updates; during a rollout two players can see different puzzles on the same date | avoid daily-affecting generator changes after launch; when one is needed, ship it as a deliberate, announced release (§7.5). In-progress daily saves keep their own puzzle (§6.7) |
| Slow phones | 10×10 Expert takes up to about 0.5 s on a laptop, maybe 2–3 s on a low-end phone | runs in the Web Worker with the generating overlay; the result is kept in memory for the session |
| Quality control | nobody sees a day before players do | tests generate every daily for a year ahead (NIGHTLY) and check each one is unique and in its band |
| A generation failure | the same failure on every device that day | the year-ahead test catches it before release; the app shows an error with Retry and a free-play button |

### 7.2 Seed scheme
- Seed: `dailySeed(date) = "daily:" + date`, e.g. `daily:2026-12-09`. Params come from `dailyParams(date)` (schedule below). Both live in the **engine**, so the app, the CLI and any future port agree.
- The app generates the daily in the worker with `generate(dailySeed(date), dailyParams(date))`; the result carries the solution, which Check and Hint need.
- `balloons daily --date <d>` prints or exports the same puzzle, for support ("is my puzzle the right one?") and testing. No daily files are committed or served.
- Daily number: `dailyNumber(date) = days since DAILY_EPOCH + 1`. `DAILY_EPOCH` is `2026-12-07` for now (Q9); changing it only renumbers the days.

### 7.3 Which day is "today"
**[DECISION] The player's local calendar date** (`new Date()` in the app, formatted `YYYY-MM-DD` from local components, not `toISOString()`, which is UTC). This matches player expectations ("today's puzzle" flips at their midnight), as in Wordle. The trade-off is that at a given moment two players in different time zones may be on different dailies. That is acceptable because the share text includes the #number.
- The app re-checks the date on `visibilitychange`, so a tab left open overnight rolls over.
- **Streak:** consecutive local dates whose daily was solved *on that date* (`completedOnDay`). Solving a past daily from the archive records a result but doesn't extend the streak. Changing the device clock can game this; with no backend, that is accepted.
- If generation fails, show "Today's puzzle couldn't be made" with the reason (too slow, stopped, other), Try again and a free-play button. Dates before `DAILY_EPOCH` and future dates redirect to `#/`.

### 7.4 Weekday schedule

| Day | Size | Tier | Score band | Rationale |
|---|---|---|---|---|
| Mon | 6×6 | easy | any | warm-up, about 2 min |
| Tue | 7×7 | easy | upper half | still only basic techniques, more steps |
| Wed | 7×7 | medium | any | first pair reasoning |
| Thu | 8×8 | medium | upper half | |
| Fri | 9×9 | hard | any | |
| Sat | 10×10 | hard | upper half | |
| Sun | 10×10 | expert | upper half ("Sunday") | the hardest tier and the upper score band; the only "tier" the daily needs beyond the four |

"Upper half" means a `minScore` equal to the p50 score of that size×tier from the calibration run (stored in the schedule table). The daily is capped at **10×10** for phone usability (Q14).

### 7.5 Versioning
- `GENERATOR_VERSION` is bumped by any change that can alter `generate(seed, params)` output: RNG, tiling, profiles, technique set or order, grading thresholds, schedule.
- **A bump changes every daily, past and future**, for each player as soon as their app updates. After launch, make such a change only when it's worth it, release it on purpose (release note, ideally on a Monday), and say so in the PR. Results already recorded keep their time and number; an in-progress daily keeps its saved puzzle.
- Golden tests (§8) fail on accidental output changes, including the daily goldens. An intentional change updates the goldens in the same PR with a bumped `GENERATOR_VERSION` and a changelog note.
- `FORMAT_VERSION` is bumped only for breaking JSON or code changes. The decoder keeps older versions.

---

## 8. Testing strategy

Tooling: **Vitest** everywhere (same config style as Vite, fast, native TS and ESM) through a root `vitest.config.ts` that lists the packages in `test.projects` (Vitest 5 replaced workspace files with projects). Add **fast-check** (dev-only) for property tests, **@vue/test-utils + happy-dom** for components, and **Playwright** for E2E and the cross-browser determinism check. Coverage target: engine ≥ 90 % lines.

### Engine unit tests
- `rules`: targets for hand-made boards (a kept 3×1 adds 3 to its row and 1 to each of its columns; a kept 2×2 adds 2 to each of its two rows and two columns; Σ rows = Σ cols); `evaluate` statuses; `isSolved`; `findMistakes`.
- `board`/`validate`: overlaps, gaps, out of bounds, wrong canonical order, targets out of range, Σ rows ≠ Σ cols, bad versions. Each case maps to a specific error code.
- `history`: undo/redo/push semantics, and redo cleared after a new move.
- `serialize`: the §3.4 test vector, CRC failure, truncated codes, `N > 15`, garbage input.
- `rng`: golden outputs; `int(n)` range; distribution sanity (chi-square, loose bounds).

### Solver and grader tests from hand-made fixtures
`test/fixtures/techniques/*.json`: at least **one minimal puzzle per technique**, built so that the technique is *required* (the solver with `maxLevel = level − 1` returns `stuck`, and with `maxLevel = level` it returns `solved`). Each fixture also asserts the **first** step's technique, lines and decisions. Include the §3.3 example (expected log as in §4, score 15, tier medium). Add grader table tests that map hand-built step logs to tiers.

### Property-based tests (fast-check, seeded so failures reproduce)
1. **Tiling:** `randomTiling(N, profile, rng)` covers each cell exactly once, respects the profile's max dims, and comes out in canonical order.
2. **Generated puzzles** (N ∈ 5..10, all tiers; 200 runs in CI, 5,000 nightly):
   - `computeTargets(solution)` equals the targets.
   - `countSolutions` = 1.
   - `solveLogically` reaches `solved` with marks equal to the solution.
   - `grade.tier` equals the requested tier.
3. **Soundness of every technique:** on random small boards (N ≤ 6, random kept sets, *not* necessarily unique), every decision of every step must agree with **all** solutions from `countSolutions(limit=∞)`. This one test catches nearly every technique bug.
4. **Complete solver vs brute force:** for boards with ≤ 16 pieces, `countSolutions` equals the 2^P enumeration count.
5. **Round-trips:** `decodeCode(encodeCode(p))` deep-equals p, and the same holds for JSON.
6. **Rules:** for a unique puzzle, solution marks give `isSolved`, and flipping any single piece gives `!isSolved`.

### Golden and determinism tests
- `test/golden/generate.json`: 40 entries `{seed, params} → code + grade` across all size×tier combinations. A failure means the generator output changed (bump the version, or it's a bug).
- `test/golden/daily.test.ts`: the share code and grade of the daily for 14 consecutive dates (two full weeks) are pinned, so a change to any daily is caught. It also runs in the three browsers. A NIGHTLY test generates every daily from `DAILY_EPOCH` to a year ahead and checks each is unique and in its band.
- **Cross-runtime:** the same golden file runs in Node (Vitest) **and** in Chromium, WebKit and Firefox through Vitest browser mode (`@vitest/browser-playwright`, a separate `engine-browser` config run by `pnpm --filter @game/engine test:browser`; it is not part of `pnpm test`). It runs `generate.test.ts` and `rng.test.ts` straight from the engine sources. This catches any engine API that behaves differently in browsers.

### CLI tests
Spawn the built binary with `node:child_process` and assert stdout JSON shape, exit codes (one test per code) and stdin input.

### Web tests
- **Component:** BoardView renders pieces at the right grid positions; ClueCell status/aria labels; Toolbar disabled states; the theme provider applies tokens.
- **Store:** act/undo/redo/reset; win sets `completedAt`; persistence save/restore round-trip; corrupt storage falls back.
- **E2E (Playwright, mobile and desktop viewports):**
  - Solve the §3.3 example by clicking and see the win dialog.
  - Solve it **keyboard-only**.
  - Reload mid-game and confirm state is restored.
  - Load the daily with a mocked date and a fixture file, then check the streak and that the share text matches its snapshot.
  - Import a non-unique code and see the banner.
  - **axe-core** scan of Home and Play reports no serious violations.

---

## 9. Milestones

Each milestone ends with something runnable and a green CI. Use small PRs, each peer-reviewed.

| # | Milestone | Deliverables | Done when |
|---|---|---|---|
| **M0** | Scaffold | pnpm workspace, tsconfig base, ESLint (+ engine restrictions), Prettier, Vitest projects config, CI (lint, typecheck, test, the engine "no deps" check) | `pnpm test` runs a trivial test in each package; CI green |
| **M1** | Engine core | types, rng, board/validate, rules, history, JSON + code serialization, `toAscii` | unit tests incl. the §3.4 test vector; `node -e` script prints the §3.3 ASCII from its JSON |
| **M2** | Solver | `countSolutions`; techniques T1–T5 and T7 (T6 behind a flag); `solveLogically`, `nextStep`; technique fixtures | example log matches §4; soundness and brute-force properties pass |
| **M3** | Generator + grader | tiling, profiles, repair, `generate`, `grade`, grading config; golden tests; perf bench script | property suite green; golden file committed; perf table §3.10 met (or combos dropped and documented) |
| **M4** | CLI | all commands except `play`; exit codes; `stats` | CLI tests green; `balloons stats` used to **calibrate** profiles/thresholds; calibration results written to `docs/calibration.md` |
| **M5** | Minimal playable web | Vite app, `#/p/:code` route, BoardView + ClueCell + PieceView (plain theme), pop/mark/cycle input, clue status, undo/redo/reset, win detection, autosave/restore | E2E "solve example by click" and "reload restores" pass |
| **M6** | Full free play | Home, NewPuzzlePanel, worker generation with cancel, import code, timer, Check, Hint (with text), keyboard play, settings | E2E keyboard-only solve; generation of 10×10 hard in a worker with UI responsive |
| **M7** | Daily | `balloons daily`, in-device daily generation (BP-40; first built as committed files), daily home page, local-date logic, results + streaks, StatsView, share result, CI immutability and coverage checks | E2E daily with mocked date; streak logic unit-tested incl. DST and month boundaries |
| **M8** | Polish and theming | Theme interface formalised; Balloons skin with pop animation and reduced motion; optional sound; second demo theme proving the seam; help/tutorial with Credits section (§13.3); drag-paint; a11y audit (axe + manual VoiceOver/TalkBack); responsive tuning; PWA/offline (optional); `balloons play` (optional) | adding the demo theme touched only `src/themes/`; axe clean; Lighthouse a11y ≥ 95 |

Calibration and playtesting (start in M4 and continue through M8): an internal playtest of about 20 puzzles per tier, recording solve times and "felt" difficulty in a sheet, then adjusting `grading.ts` and the profiles (each adjustment is a `GENERATOR_VERSION` bump). Do this **before** launch: after launch every generator change also changes the dailies (§7.5).

---

## 10. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Low uniqueness rate at 11–12 with many small pieces | slow or failed generation | limit 1×1 weight; repair-by-merge; measure with `stats`; drop size×tier combos that miss targets |
| Requested tier rarely hit (e.g. "expert" at 5×5 rarely possible; with cell counting, hard and expert are rarer overall because clues carry more information) | generation timeouts | per-size tier availability table derived from `stats`; the UI only offers valid combos |
| Grades don't match human feel (e.g. T4 overlap is easier for humans than T3 subset, or band sums are "obvious") | frustrated players, uneven week | thresholds in config; playtest; consider weighting by *how many lines/pieces are involved* and *distance between lines* (adjacent rows are easier to see) |
| Non-determinism across engines (sort, iteration order, `Intl`) | dailies or shared seeds differ across platforms | integer-only RNG, lint bans, cross-browser golden tests; dailies are static anyway |
| Touch precision on 10–12 boards | mis-taps | tool mode, long-press, undo, cap the daily at 10×10 |
| Name or trademark conflict with the original puzzle type, or missing attribution | rebrand or takedown after launch | never use the name "Tilepaint" or Nikoli branding as our product name; write our own rules text, puzzles and art; keep the credit (§13.3); legal check before public launch (Q20) |
| Theme abstraction leaks (e.g. "pop" in core components) | costly re-theme later | lint grep for theme words outside `src/themes/`, plus the second demo theme in M8 |
| Future dailies publicly fetchable | spoilers or cheating | accepted (no leaderboard); revisit with a backend |
| localStorage cleared or private mode | lost streaks | documented; optional export/import of stats as JSON (post-v1) |

---

## 11. Open questions and things I would decide differently

The proposed default is given for each question. Build with the default unless told otherwise.

1. **Clue status semantics.** The brief says under/exact/over but not what is counted. *Default:* count the cells covered by **standing** pieces (undecided + kept), so all clues start "over" and you pop down to exact. The alternative (count only kept marks) makes marks mandatory.
2. **Win condition.** *Default:* solved when the standing pieces satisfy every clue; kept-marks are optional. For a unique puzzle this equals the solution.
3. **Input model.** The brief proposes click-to-cycle through 3 states. *I would change this* to separate Pop and Mark actions (§6.4) and keep cycling as an option. Confirm.
4. **Guessing.** *Default:* depth-1 contradiction (T7) allowed in **Expert only**; nothing deeper, no uniqueness reasoning. Alternative: forbid T7 too, making Expert = triple-window. Decide after playtests.
5. **Piece size limits.** *Default:* max side 4 (code format limit), max area 8; is 1×4 allowed? Are 3×3 and bigger acceptable visually as "balloons"?
6. **Time zone.** *Default:* the player's local date. Alternative: a single global day (UTC or Europe/Amsterdam) so everyone shares the puzzle at the same moment.
7. **Archive.** Can players play past dailies? *Default:* yes, from StatsView, but they don't count towards the streak.
8. **Future dailies visible** in static files. *Default:* accepted.
9. **Launch date** (`DAILY_EPOCH`) for daily numbering. *Default:* `2026-12-07` (set in BP-40 so the daily works now); changing it before launch only renumbers the days.
10. **Hosting:** which static host and domain? This affects the CSP headers. **PWA/offline: decided, yes for v1** (BP-37): hand-written service worker and precached app (dailies are generated on the device since BP-40, so they need no caching); see `docs/deploy.md`. Only the host and domain remain open.
11. **Naming:** package scope `@game/*` and format id `rect-count-puzzle` are placeholders. Is there a product name and owner?
12. **Sound assets:** who supplies them, and under what license?
13. **Hints and checks vs streak/share:** do hints break a streak? *Default:* no; they are shown as 💡n in the share text.
14. **Board size cap:** daily ≤ 10×10, free play ≤ 12×12. Is 12×12 on phones acceptable, or should free play be limited to 10 on small viewports?
15. **i18n:** are other languages (NL/ES) needed? *Default:* keep all UI strings in the theme and strings files from day one, English only for v1.
16. **Band-sum technique:** does it belong in the human technique set? *Default:* off until playtests show players use it.
17. **Imported non-unique puzzles:** allow playing them (default, with a banner) or reject them?
18. **Initial full lines.** "A clue of N → keep everything in the line" is only true at the start. Later it generalises to `need = cap` (T2). The plan treats T1 as the initial-state special case for grading purposes; confirm that Easy may use both.
19. **Who invented Tilepaint?** The Nikoli page gives the rules but names no inventor. Secondary sources agree Nikoli published and popularised it, but they disagree on who first devised it; Nikoli puzzle types often begin as reader submissions. *Default:* credit Nikoli as the **publisher** (accurate either way) and name no individual until someone confirms it from a primary source.
20. **Legal check before public launch.** Puzzle mechanics are generally not protected, but puzzle *names* can be trademarks. Ask a legal adviser to confirm the product name and the credit wording. This plan is not legal advice.
21. **Tilepaint-style variants.** *Decided 2026-12-09:* clues count **cells** (as in Tilepaint), not pieces; the whole plan uses weighted line sums. Still open: clues that split a line into segments, or non-rectangular tiles (§13.2). *Default:* not in v1.
22. **Picture reveal.** In Tilepaint the solution shows an outline of an object. *Default:* no, because our generator is random. A themed "picture daily" would need hand-made or image-derived puzzles; consider it after v1.

---

## 12. Definition of done (v1)

- [ ] Engine: zero runtime deps, documented public API, ≥ 90 % coverage, property and golden suites green, perf targets met.
- [ ] CLI: all commands; JSON output and exit codes as specified.
- [ ] Web: free play (5–12, the offered tiers), import/share by code, daily with streaks and share text, autosave, undo/redo, hints, check, keyboard and screen-reader play, reduced motion, three themes (Balloons, Bubble wrap, Plain).
- [ ] Every daily from `DAILY_EPOCH` to a year ahead generates, unique and in band (NIGHTLY); daily goldens pass in Node and three browsers.
- [ ] Playtest calibration documented in `docs/calibration.md`.
- [ ] No third-party runtime calls; CSP in place; every change peer-reviewed before merge.
- [ ] Tilepaint/Nikoli credit present in the in-app Help → Credits, the root `README.md` and `packages/engine/README.md` (§13.3); Q20 legal check done.

---

## 13. Origin, credit and relationship to Tilepaint

### 13.1 Source
Balloons is based on **Tilepaint**, a pencil-and-paper logic puzzle published by **Nikoli Co., Ltd.**, the Japanese publisher behind many classic logic puzzles. Official rules page: <https://www.nikoli.co.jp/en/puzzles/tilepaint/> (page footer: © NIKOLI Co., Ltd.).

What the page says, paraphrased (we don't copy its wording into the product):
- The grid is divided by bold lines into areas called **tiles**.
- A tile is either **fully coloured or fully uncoloured**.
- Numbers sit in cells split by a **diagonal line**. Each number gives how many **coloured cells** lie to its right (or below it), up to the grid edge or the next numbered diagonal cell.
- The finished solution shows the **outline of an object**.

The page gives no inventor or history (see Q19).

### 13.2 What Balloons keeps and changes

| Aspect | Tilepaint (per Nikoli's page) | Balloons (this plan) |
|---|---|---|
| Atomic unit | tile (area enclosed by bold lines; shape not restricted on the page) | balloon = **axis-aligned rectangle** only |
| Unit decision | colour the whole tile or none of it | pop the whole balloon or keep it (same principle, **kept from Tilepaint**) |
| What a clue counts | **coloured cells** | **cells covered by unpopped balloons** (same as Tilepaint) |
| Clue placement | in diagonal clue cells; a line can be split into segments by further clue cells | exactly **one clue per full row and column**, outside the grid |
| Solution | forms a picture | abstract; no picture |
| Puzzle source | hand-made by Nikoli authors | **original**, generated by our seeded generator |

Why these changes:
- Rectangles keep generation, the share code (§3.4) and touch input simple.
- Full-line clues keep the layout clean on phones.

### 13.3 Attribution the product must carry
Place this credit text (or an approved variant, Q20) in **Help → Credits**, the repository **README.md** and **packages/engine/README.md**:

> Balloons is based on **Tilepaint**, a logic puzzle published by Nikoli Co., Ltd., with original puzzles and presentation. Learn the original: https://www.nikoli.co.jp/en/puzzles/tilepaint/.
> Balloons is not affiliated with or endorsed by Nikoli.
> Balloons was also inspired by a December 2026 puzzle from **Puzzled Pint**: https://puzzledpint.org/.

Rules for the build:
- Never use "Tilepaint", "Nikoli" or Nikoli artwork as our product name or branding.
- Don't copy Nikoli's rules text, sample puzzles or images. The tutorial and all puzzles are our own.
- The credit links (Nikoli and Puzzled Pint) are plain `<a href>`s with `rel="noopener"`. Load nothing from nikoli.co.jp or puzzledpint.org at runtime, in line with the "no third-party calls" rule in §6.11.

### 13.4 AI-assistance disclosure
A simple note that AI helped make the app (BP-41), for players who would rather not use something made with AI's help. It is not a legal disclosure. Shown in **Help → About this app** (a section of its own, next to Credits; see brief §8.4) and under the heading "About / AI assistance" in the repository **README.md**. Nowhere else: not in share text, the board, the win moment or the first-run invitation.

The text below is fixed in the same way as §13.3: change it here only, then copy it word for word. `{appTitle}` is the active theme's `appTitle` string (Q15); the README uses the name "Balloons".

> {appTitle} was designed and built with the assistance of an AI assistant (a large language model).
>
> The puzzles are not made by AI: every puzzle comes from the app's own puzzle generator, which builds it from a seed and checks it has exactly one solution.

Rules for the build:
- Say "with the assistance of", never "made by AI": AI helped build the app, it didn't make it alone.
- Don't name a vendor or model in the text.
- No links, no third-party loads and no `v-html` in the section.
