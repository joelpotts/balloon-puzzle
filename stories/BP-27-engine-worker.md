# BP-27 · Engine Web Worker, RPC, import-code flow

| Field | Value |
|---|---|
| Milestone | M6 |
| Size | **M** |
| Model | **Sonnet 5.5** |
| Depends on | BP-15, BP-23, BP-39 (and BP-25 for the store integration) |
| Plan refs | PLAN §6.6 (main thread vs worker, protocol, cancel, loading a code), §6.11 (untrusted input), §3.6 (node limit) |

## Goal
Run the heavy engine calls (generation, uniqueness check, grading) off the main thread, with cancel support, and use them for puzzles loaded from codes.

## Spec

### Worker (`src/engine/engine.worker.ts`)
- Created with `new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' })`.
- Operations:
  - `generate(seed: string, params: GenerateParams)` → `Result<{ code, solution: string, grade }>`
  - `analyse(code: string)` → `Result<{ count: number; exhausted: boolean; solution?: string; grade?: Grade }>`. Runs `countSolutions(board, 2, { nodeLimit: 2_000_000 })`. If unique, it also runs `grade(board, { allowContradiction: true })`.
- Protocol (hand-written, about 40 lines, no comlink):
  - request `{ id: number, op: 'generate' | 'analyse', args: [...] }`
  - reply `{ id, ok: true, value } | { id, ok: false, error: { code, message } }`
  - Results are plain JSON (`Solution` sent as a `'0'/'1'` string).

### Client (`src/engine/useEngineWorker.ts`)
- Lazily spawns a singleton worker and returns promise-based `generate` and `analyse`, plus `cancel()`.
- **`cancel()` = `worker.terminate()`**: reject all pending promises with `{ code: 'CANCELLED' }`, and re-spawn lazily on the next call.
- A watchdog timeout (default 30 s for `generate`, 10 s for `analyse`) terminates the worker and rejects with `TIMEOUT`.

### `GeneratingOverlay.vue`
- Appears only if a request takes **> 150 ms**: a spinner, "Creating puzzle…" and a **Cancel** button that calls `cancel()` and navigates back.
- It doesn't block keyboard focus (it's a dialog with focus trap while visible).

### Import-code flow (PlayView, `#/p/:code`)
1. `decodeCode` on the main thread. On error, show the "isn't valid" message.
2. `analyse(code)` in the worker:
   - **unique:** store `solution`, which enables Check and Hint
   - **count ≠ 1:** show a non-blocking banner ("This puzzle has more than one solution; any valid answer counts"), keep playing, and disable Check/Hint
   - **not exhausted:** banner "Couldn't verify this puzzle"; same behaviour
3. Remove BP-25's main-thread `countSolutions` fallback.

### CSP
`worker-src 'self'` (already set in BP-23, as in PLAN §6.11; verify the production build works).

## As built
- The store exposes `analysis: { status, grade }` (`idle | pending | unique | multiple | none | unverified`) next to `solution`. BP-29 enables Check and Hint when `solution !== null`. PlayView also sets `data-analysis` on its root element, which the E2E tests read until Check and Hint exist.
- `none` (zero solutions) gets its own banner: "This puzzle has no valid solution."
- The route `#/p/new?size=&tier=&seed=` (`GeneratePuzzleView`) runs the generation behind the overlay and then opens the result; BP-28 replaces it with the real New puzzle screen.
- Lint: `generate`, `countSolutions` and `grade` may be imported only by `engine.worker.ts`, `engineOps.ts` (the worker's logic) and tests.

## Existing code (as built in BP-25)
- `gameStore.ts` computes the solution with `solveOnMainThread` (boards of ≤ 60 pieces, `countSolutions` with `nodeLimit` 100,000; otherwise `null`). Replace it with the worker call and drop the 60-piece cap.

## Existing code (as built in BP-15)
- `generate` is synchronous and checks `hooks.shouldAbort` once per attempt, so a cancel message can't reach it mid-call: keep `cancel()` = `worker.terminate()` as specified. Use `onProgress(attempt)` for progress messages.

## Acceptance criteria
- [ ] Unit tests for the RPC client with a fake Worker: id matching, error propagation, cancel rejects pending calls, timeout.
- [ ] E2E: open the example code; Check and Hint become enabled after analysis. Open a crafted non-unique code (built in the test from a 3×3 of nine 1×1 pieces with all targets 1, so 6 solutions: `encodeCode` in Node during test setup; the engine accepts sizes 3..15 only, so a 2×2 board is not a valid code) and the banner shows.
- [ ] E2E: start a 12×12 generation (expose a test-only route `#/p/new?size=12&tier=expert`, or use the BP-28 UI if merged), click Cancel within 300 ms; the overlay closes, and the app stays responsive (a click on Home works).
- [ ] The main thread never calls `generate` or `countSolutions` (grep check or lint restriction in `src/**` outside `src/engine/engine.worker.ts`).
