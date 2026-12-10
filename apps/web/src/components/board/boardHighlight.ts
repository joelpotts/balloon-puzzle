import { Mark } from '@game/engine';
import type { Board, Marks, Step } from '@game/engine';

/** Which kind of hint highlight a piece gets: "this one" or one of the pieces involved. */
export type PieceHintKind = 'target' | 'involved';

/** The pieces a hint is about, in the two kinds the board draws differently. */
export interface PieceHighlight {
  /** "This one": the pieces the step decides. */
  target: number[];
  /** The other standing pieces in the step's lines. */
  involved: number[];
}

/** What the board draws for a hint: the lines (clue ids, rows first) and the pieces in them. */
export interface BoardHighlight {
  lines: number[];
  pieces: PieceHighlight;
}

/** A highlight with nothing in it. */
export const NO_HIGHLIGHT: BoardHighlight = { lines: [], pieces: { target: [], involved: [] } };

/**
 * Works out what to highlight for a step (PLAN §3.9): its `lines`, its `decisions` as the target
 * pieces, and every other standing piece (not removed) touching those lines as involved.
 * A removed piece can't change a line any more, so it is left out.
 */
export function highlightFromStep(board: Board, marks: Marks, step: Step | null): BoardHighlight {
  if (step === null) {
    return NO_HIGHLIGHT;
  }
  const target = step.decisions.map(({ piece }) => piece);
  const involved = new Set<number>();
  for (const lineId of step.lines) {
    for (const pieceId of board.linePieces[lineId] ?? []) {
      if (!target.includes(pieceId) && marks[pieceId] !== Mark.REMOVED) {
        involved.add(pieceId);
      }
    }
  }
  return {
    lines: step.lines,
    pieces: { target, involved: [...involved].sort((a, b) => a - b) },
  };
}
