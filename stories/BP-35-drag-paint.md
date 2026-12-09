# BP-35 · Drag-paint input

| Field | Value |
|---|---|
| Milestone | M8 |
| Size | **S** |
| Model | **Sonnet 5.5** |
| Depends on | BP-25 |
| Plan refs | PLAN §6.4 (polish: drag-painting) |

## Goal
Press and drag across pieces to apply the same change to each of them in one stroke, as in Picross-style apps. One stroke is one undo step.

## Spec
- **On `pointerdown`** on a piece:
  - determine the action (from the button, tool or long-press as in BP-25)
  - compute the first piece's transition `S → T`
  - apply it immediately
  - `setPointerCapture`
- **On `pointermove`:** find the piece under the pointer (`document.elementFromPoint` plus the `data-piece-id` attribute). If it's a new piece whose current mark is `S`, apply `S → T` to it. Pieces in any other state are skipped.
- **On `pointerup`/`pointercancel`:** commit all moves of the stroke as **one `MoveBatch`** (`pushBatch`).
  - During the stroke, update the marks optimistically for rendering, but push the history only once.
  - On cancel, keep the moves already applied (same as up).
- **Touch:** dragging starts only after the pointer moves > 8 px from the start. A long-press (400 ms without moving) still triggers the secondary action, and a long-press followed by a drag paints with the secondary action.
- Don't break the scrolling of the page outside the board. The board uses `touch-action: none` while a stroke is active and `manipulation` otherwise. A browser reads `touch-action` when the touch starts, so the board also cancels `touchmove` for a touch that began on a piece. Scrolling by dragging from a piece is therefore off; scrolling from anywhere else works.
- `BoardView` has an opt-in `dragPaint` prop (off by default, so the tutorial's board is unchanged). With it, the board emits `strokeStart`, `strokeOver` and `strokeEnd`; the long-press timer lives in the board, not in each piece.
- Cycle mode: drag-paint uses the first piece's cycle transition `S → T` the same way.
- Keyboard: no change.

## Acceptance criteria
- [ ] Unit tests for the stroke reducer (pure function: `strokeStep(marks, stroke, piece) → { marks, stroke }`): skips pieces not in S, doesn't re-apply to a revisited piece, produces one batch.
- [ ] E2E (desktop): drag across the three rightmost pieces of a row; all change; a single Undo restores all of them.
- [ ] E2E (mobile-webkit): a touch drag paints; a tap still works; a long-press still marks.
