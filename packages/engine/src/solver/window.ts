import { Mark } from '../types.js';
import type { SolverContext } from './types.js';

/** Windows whose search space `Π (s_g + 1)` is larger than this are skipped (PLAN.md §3.6). */
const MAX_WINDOW_VECTORS = 100_000;

/** A decision a window proves. */
export interface WindowDecision {
  piece: number;
  value: Mark;
}

/** What `analyseWindow` proves, plus the numbers needed to explain it. */
export interface WindowAnalysis {
  /** Ascending piece id; empty when the window proves nothing. */
  decisions: WindowDecision[];
  /**
   * `needs` (per window line), then per group in ascending signature order: `groupSizes`,
   * `groupPieces` (flattened, split by `groupSizes`), `groupLines` (the line ids each group
   * touches, flattened, split by `groupLineCounts`), and `groupMin`/`groupMax` (fewest and
   * most kept over every feasible count vector).
   */
  detail: Record<string, number | number[]>;
}

/**
 * Debug counters for the window routine. `skipped` counts windows that were too large to
 * enumerate; PLAN.md §3.6 expects it to stay 0 for N ≤ 12. Reading it never changes results.
 */
export const windowStats = { skipped: 0 };

/** Pieces of a window that touch exactly the same window lines. */
interface Group {
  /** Bit i set when the group touches `lineIds[i]`. */
  signature: number;
  pieces: number[];
}

/**
 * The count-based window: groups the unknown pieces of `lineIds` by which of those lines they
 * touch, enumerates every feasible number of kept pieces per group, and decides every group
 * that is 0 (remove all) or full (keep all) in each feasible vector. See PLAN.md §3.6
 * "Generalised window reasoning".
 *
 * @returns null when no vector is feasible (the loop then finds the contradiction) or when the
 * window is too large to enumerate.
 */
export function analyseWindow(
  ctx: Readonly<SolverContext>,
  lineIds: readonly number[],
): WindowAnalysis | null {
  const needs = lineIds.map((lineId) => ctx.need[lineId]!);
  const groups = groupBySignature(ctx, lineIds);
  const vectorCount = groups.reduce((product, group) => product * (group.pieces.length + 1), 1);
  if (vectorCount > MAX_WINDOW_VECTORS) {
    windowStats.skipped++;
    return null;
  }
  const bounds = findGroupBounds(groups, needs);
  if (!bounds) {
    return null;
  }
  return {
    decisions: decideGroups(groups, bounds),
    detail: describeWindow(groups, bounds, needs, lineIds),
  };
}

function groupBySignature(ctx: Readonly<SolverContext>, lineIds: readonly number[]): Group[] {
  const signatureOf = new Map<number, number>();
  for (const [bit, lineId] of lineIds.entries()) {
    for (const piece of ctx.unknown[lineId]!) {
      signatureOf.set(piece, (signatureOf.get(piece) ?? 0) | (1 << bit));
    }
  }
  const piecesBySignature = new Map<number, number[]>();
  const sortedPieces = [...signatureOf.keys()].sort((a, b) => a - b);
  for (const piece of sortedPieces) {
    const signature = signatureOf.get(piece)!;
    const pieces = piecesBySignature.get(signature) ?? [];
    pieces.push(piece);
    piecesBySignature.set(signature, pieces);
  }
  return [...piecesBySignature.entries()]
    .sort(([a], [b]) => a - b)
    .map(([signature, pieces]) => ({ signature, pieces }));
}

/** The fewest and most kept pieces per group over every feasible count vector. */
interface GroupBounds {
  min: number[];
  max: number[];
}

/**
 * Depth-first enumeration of the count vectors `x` with `Σ_{g ∋ L} x_g = need(L)` for every
 * window line. Branches are cut as soon as a line's remaining need is negative or larger than
 * what the remaining groups can still supply. Returns null when no vector is feasible.
 */
function findGroupBounds(groups: readonly Group[], needs: readonly number[]): GroupBounds | null {
  const capacityFrom = remainingCapacities(groups, needs.length);
  const remaining = [...needs];
  const counts = new Array<number>(groups.length).fill(0);
  const min = new Array<number>(groups.length).fill(Infinity);
  const max = new Array<number>(groups.length).fill(-Infinity);
  let isFeasible = false;

  const visit = (groupIndex: number): void => {
    if (!canStillMeet(remaining, capacityFrom[groupIndex]!)) {
      return;
    }
    if (groupIndex === groups.length) {
      isFeasible = true;
      for (const [index, count] of counts.entries()) {
        min[index] = Math.min(min[index]!, count);
        max[index] = Math.max(max[index]!, count);
      }
      return;
    }
    const { signature, pieces } = groups[groupIndex]!;
    for (let count = 0; count <= pieces.length; count++) {
      counts[groupIndex] = count;
      addToLines(remaining, signature, -count);
      visit(groupIndex + 1);
      addToLines(remaining, signature, count);
    }
  };
  visit(0);

  return isFeasible ? { min, max } : null;
}

/** `capacityFrom[groupIndex][bit]`: how many pieces the groups from `groupIndex` on hold in window line `bit`. */
function remainingCapacities(groups: readonly Group[], lineCount: number): number[][] {
  const capacityFrom: number[][] = [new Array<number>(lineCount).fill(0)];
  for (let groupIndex = groups.length - 1; groupIndex >= 0; groupIndex--) {
    const { signature, pieces } = groups[groupIndex]!;
    const capacity = capacityFrom[0]!.map((total, bit) =>
      hasBit(signature, bit) ? total + pieces.length : total,
    );
    capacityFrom.unshift(capacity);
  }
  return capacityFrom;
}

function canStillMeet(remaining: readonly number[], capacity: readonly number[]): boolean {
  return remaining.every((need, bit) => need >= 0 && need <= capacity[bit]!);
}

function addToLines(remaining: number[], signature: number, amount: number): void {
  for (let bit = 0; bit < remaining.length; bit++) {
    if (hasBit(signature, bit)) {
      remaining[bit]! += amount;
    }
  }
}

function hasBit(signature: number, bit: number): boolean {
  return (signature & (1 << bit)) !== 0;
}

function decideGroups(groups: readonly Group[], bounds: GroupBounds): WindowDecision[] {
  const decisions: WindowDecision[] = [];
  for (const [index, { pieces }] of groups.entries()) {
    if (bounds.max[index] === 0) {
      decisions.push(...pieces.map((piece) => ({ piece, value: Mark.REMOVED })));
    } else if (bounds.min[index] === pieces.length) {
      decisions.push(...pieces.map((piece) => ({ piece, value: Mark.KEPT })));
    }
  }
  return decisions.sort((a, b) => a.piece - b.piece);
}

function describeWindow(
  groups: readonly Group[],
  bounds: GroupBounds,
  needs: number[],
  lineIds: readonly number[],
): Record<string, number[]> {
  const linesOf = (signature: number): number[] =>
    lineIds.filter((_, bit) => hasBit(signature, bit));
  return {
    needs,
    groupSizes: groups.map(({ pieces }) => pieces.length),
    groupPieces: groups.flatMap(({ pieces }) => pieces),
    groupLines: groups.flatMap(({ signature }) => linesOf(signature)),
    groupLineCounts: groups.map(({ signature }) => linesOf(signature).length),
    groupMin: bounds.min,
    groupMax: bounds.max,
  };
}
