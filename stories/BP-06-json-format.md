# BP-06 · Versioned puzzle JSON format

| Field | Value |
|---|---|
| Milestone | M1 |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-02, BP-04 |
| Plan refs | PLAN §3.3 (format, example, validation rules), §7.2 (daily `meta.daily`), §7.5 (versioning) |

## Goal
Read and write the canonical puzzle file format, used by the CLI, the daily files and import/export, with strict validation of untrusted input.

## Spec (`src/serialize/puzzleFile.ts`)
```ts
export interface PuzzleFile {
  format: 'rect-count-puzzle';
  formatVersion: 1;
  size: number;
  pieces: [row: number, col: number, width: number, height: number][];  // canonical order
  rowTargets: number[];
  colTargets: number[];
  solution?: string;          // '0'/'1' per piece, 1 = kept
  meta?: {
    id?: string;              // share code (BP-07); optional here to avoid a hard dependency
    generatorVersion?: number; engineVersion?: string; seed?: string | null;
    tier?: Tier; score?: number; maxLevel?: number;
    techniques?: Record<string, number>;
    daily?: { date: string; number: number; weekday: number };   // weekday 1=Mon..7=Sun
    [k: string]: unknown;     // forward-compatible: unknown meta keys are preserved
  };
}
export function toPuzzleFile(input: { puzzle: Puzzle; solution?: Solution; meta?: PuzzleFile['meta'] }): PuzzleFile;
export function parsePuzzleFile(json: unknown): Result<{ puzzle: Puzzle; solution?: Solution; file: PuzzleFile }>;
export const MAX_PUZZLE_JSON_BYTES = 65536;   // callers check raw text length before JSON.parse
```

### Validation (in order, first failure wins; `path` points at the field)
1. `format` must equal `'rect-count-puzzle'`, else `UNKNOWN_FORMAT`. `formatVersion` must be an integer; `> FORMAT_VERSION` gives `UNSUPPORTED_VERSION`.
2. Convert tuples to `Piece` objects (id = index), then run `validatePuzzle` (BP-02) and pass its error codes through.
3. If `solution` is present: it must have length = piece count and contain only `0`/`1` (`BAD_SOLUTION`), and `computeTargets(solution)` must equal the targets (`SOLUTION_MISMATCH`).
4. **Uniqueness is NOT checked here** (that belongs to the CLI `validate` and `countSolutions`).

`toPuzzleFile` output key order must be stable (as listed above), so that files diff cleanly. Serialize with `JSON.stringify(file, null, 2)` in callers, with a trailing newline.

## Acceptance criteria
- [ ] Round-trip: `parsePuzzleFile(toPuzzleFile(x))` deep-equals `x` for example5 and for 100 random valid tilings (property test).
- [ ] The PLAN §3.3 example JSON is checked in as `test/fixtures/example5.json` and parses to the BP-02 fixture.
- [ ] One test per error code, including malformed types (`size: "5"`), extra unknown top-level keys (allowed and ignored), and unknown `meta` keys (preserved).
- [ ] A file with `formatVersion: 2` gives `UNSUPPORTED_VERSION`.
- [ ] Hostile input (`__proto__` keys, huge arrays, deeply nested objects) is rejected without throwing.
