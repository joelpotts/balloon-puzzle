import { Mark } from '../types.js';
import type { SolverContext } from './types.js';

/** Windows whose search space `Π (s_g + 1)` is larger than this are skipped (PLAN.md §3.6). */
const MAX_WINDOW_VECTORS = 100_000;
/** A piece covers at most 4 cells of a line, so 3 bits per window line encode a weight. */
const BITS_PER_WEIGHT = 3;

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
   * `needs` (cells, per window line), then per group in ascending signature order:
   * `groupSizes`, `groupPieces` (flattened, split by `groupSizes`), `groupLines` (the line ids
   * each group touches, flattened, split by `groupLineCounts`), `groupWeights` (the group's
   * cells in each of those lines, aligned with `groupLines`), and `groupMin`/`groupMax`
   * (fewest and most kept pieces over every feasible count vector).
   */
  detail: Record<string, number | number[]>;
}

/**
 * Debug counters for the window routine. `skipped` counts windows that were too large to
 * enumerate; PLAN.md §3.6 expects it to stay 0 for N ≤ 12. Reading it never changes results.
 */
export const windowStats = { skipped: 0 };

/** Pieces of a window with exactly the same weight in every window line. */
interface Group {
  /** The weight vector packed into one number, for sorting: 3 bits per window line. */
  signature: number;
  /** `weights[i]`: cells of each piece of the group in `lineIds[i]` (0 when not touching). */
  weights: number[];
  pieces: number[];
}

/**
 * The weighted count window: groups the unknown pieces of `lineIds` by their weight vector over
 * those lines, enumerates every feasible number of kept pieces per group (`Σ_g x_g · w_g(L) =
 * need(L)` for each window line L), and decides every group that is 0 (remove all) or full
 * (keep all) in each feasible vector. See PLAN.md §3.6 "Generalised window reasoning".
 *
 * @returns null when no vector is feasible (the loop then finds the contradiction) or when the
 * window is too large to enumerate.
 */
export function analyseWindow(
  ctx: Readonly<SolverContext>,
  lineIds: readonly number[],
): WindowAnalysis | null {
  const needs = lineIds.map((lineId) => ctx.need[lineId]!);
  const groups = groupByWeights(ctx, lineIds);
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

function groupByWeights(ctx: Readonly<SolverContext>, lineIds: readonly number[]): Group[] {
  const weightsOf = new Map<number, number[]>();
  for (const [position, lineId] of lineIds.entries()) {
    const lineWeights = ctx.unknownWeights[lineId]!;
    for (const [index, piece] of ctx.unknown[lineId]!.entries()) {
      const weights = weightsOf.get(piece) ?? new Array<number>(lineIds.length).fill(0);
      weights[position] = lineWeights[index]!;
      weightsOf.set(piece, weights);
    }
  }
  const groupsBySignature = new Map<number, Group>();
  const sortedPieces = [...weightsOf.keys()].sort((a, b) => a - b);
  for (const piece of sortedPieces) {
    const weights = weightsOf.get(piece)!;
    const signature = packWeights(weights);
    const group = groupsBySignature.get(signature) ?? { signature, weights, pieces: [] };
    group.pieces.push(piece);
    groupsBySignature.set(signature, group);
  }
  return [...groupsBySignature.values()].sort((a, b) => a.signature - b.signature);
}

/** Packs a weight vector into one number, first window line in the lowest bits. */
function packWeights(weights: readonly number[]): number {
  return weights.reduceRight((packed, weight) => (packed << BITS_PER_WEIGHT) | weight, 0);
}

/** The fewest and most kept pieces per group over every feasible count vector. */
interface GroupBounds {
  min: number[];
  max: number[];
}

/**
 * Depth-first enumeration of the count vectors `x` with `Σ_g x_g · w_g(L) = need(L)` for every
 * window line. Branches are cut as soon as a line's remaining need is negative or larger than
 * the cells the remaining groups can still cover. Returns null when no vector is feasible.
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
    const { weights, pieces } = groups[groupIndex]!;
    for (let count = 0; count <= pieces.length; count++) {
      counts[groupIndex] = count;
      addToLines(remaining, weights, -count);
      visit(groupIndex + 1);
      addToLines(remaining, weights, count);
    }
  };
  visit(0);

  return isFeasible ? { min, max } : null;
}

/** `capacityFrom[groupIndex][i]`: the cells the groups from `groupIndex` on cover in window line `i`. */
function remainingCapacities(groups: readonly Group[], lineCount: number): number[][] {
  const capacityFrom: number[][] = [new Array<number>(lineCount).fill(0)];
  for (let groupIndex = groups.length - 1; groupIndex >= 0; groupIndex--) {
    const { weights, pieces } = groups[groupIndex]!;
    const capacity = capacityFrom[0]!.map(
      (total, position) => total + weights[position]! * pieces.length,
    );
    capacityFrom.unshift(capacity);
  }
  return capacityFrom;
}

function canStillMeet(remaining: readonly number[], capacity: readonly number[]): boolean {
  return remaining.every((need, position) => need >= 0 && need <= capacity[position]!);
}

/** Adds `count` pieces of a group (negative to take them away) to every window line's need. */
function addToLines(remaining: number[], weights: readonly number[], count: number): void {
  for (let position = 0; position < remaining.length; position++) {
    remaining[position]! += weights[position]! * count;
  }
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
  const touched = (weights: readonly number[]): number[] =>
    lineIds.flatMap((_, position) => (weights[position]! > 0 ? [position] : []));
  return {
    needs,
    groupSizes: groups.map(({ pieces }) => pieces.length),
    groupPieces: groups.flatMap(({ pieces }) => pieces),
    groupLines: groups.flatMap(({ weights }) =>
      touched(weights).map((position) => lineIds[position]!),
    ),
    groupLineCounts: groups.map(({ weights }) => touched(weights).length),
    groupWeights: groups.flatMap(({ weights }) =>
      touched(weights).map((position) => weights[position]!),
    ),
    groupMin: bounds.min,
    groupMax: bounds.max,
  };
}
