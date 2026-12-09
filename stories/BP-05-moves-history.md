# BP-05 · Moves and undo/redo history

| Field | Value |
|---|---|
| Milestone | M1 |
| Size | **S** |
| Model | **Haiku 5.5** |
| Depends on | BP-02 |
| Plan refs | PLAN §3.2 (moves & history API), §6.3 (reset is undoable) |

## Goal
Pure, serializable undo/redo, so that every platform port gets identical history behaviour.

## Spec (`src/history.ts`)
```ts
export interface Move { piece: number; from: Mark; to: Mark }
export type MoveBatch = Move[];                      // one user action (a single click, a reset, a drag-paint stroke)
export interface History { past: MoveBatch[]; future: MoveBatch[] }

export const emptyHistory: () => History;
export function applyBatch(marks: Marks, batch: MoveBatch): Marks;        // returns NEW array; throws if a move's `from` ≠ current mark
export function pushBatch(h: History, batch: MoveBatch): History;         // appends to past, clears future; ignores empty batches
export function undo(marks: Marks, h: History): { marks: Marks; history: History } | null;  // applies the inverse in reverse order
export function redo(marks: Marks, h: History): { marks: Marks; history: History } | null;
export function resetBatch(marks: Marks): MoveBatch;                      // every non-UNKNOWN piece → UNKNOWN
```
The plan's single-`Move` API (`applyMove`, `pushMove`) is generalised to **batches** so that reset and drag-paint undo as one step (PLAN §6.3 allows this). Also export `applyMove(marks, m)` as a convenience for single moves.

- Never mutate inputs.
- `History` must survive `JSON.parse(JSON.stringify(h))`.
- No size limit in the engine (the app may trim `past`).

## Acceptance criteria
- [ ] Unit tests: push → undo → redo round-trip; a new push after undo clears `future`; undo/redo on empty returns `null`; reset batch undoes in one step; a stale `from` throws.
- [ ] Property test: for any random sequence of valid batches, undoing all of them returns the original marks, and redoing all returns the final marks.
- [ ] Inputs are unchanged after every call (deep-freeze inputs in tests).
