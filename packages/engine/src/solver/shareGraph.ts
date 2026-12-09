import { Mark } from '../types.js';
import type { SolverContext } from './types.js';

/**
 * `shares[a][b]` is true when lines a and b (a ≠ b) have at least one unknown piece in common.
 * Window techniques build it once per solver step to pick candidate pairs and triples
 * (PLAN.md §3.6 "Candidate selection").
 */
export function buildShareGraph(ctx: Readonly<SolverContext>): boolean[][] {
  const lineCount = ctx.unknown.length;
  const shares = Array.from({ length: lineCount }, () => new Array<boolean>(lineCount).fill(false));
  for (const [piece, mark] of ctx.marks.entries()) {
    if (mark === Mark.UNKNOWN) {
      linkAll(shares, ctx.board.pieceLines[piece]!);
    }
  }
  return shares;
}

/** Marks every pair of these lines as sharing. */
function linkAll(shares: boolean[][], lineIds: readonly number[]): void {
  for (const a of lineIds) {
    for (const b of lineIds) {
      if (a !== b) {
        shares[a]![b] = true;
      }
    }
  }
}

/** True when every piece of `inner` is also in `outer`. */
export function isSubsetOf(inner: readonly number[], outer: readonly number[]): boolean {
  const outerSet = new Set(outer);
  return inner.every((piece) => outerSet.has(piece));
}

/** True when two line ids are both rows or both columns. */
export function areParallel(ctx: Readonly<SolverContext>, a: number, b: number): boolean {
  return ctx.board.lines[a]!.axis === ctx.board.lines[b]!.axis;
}
