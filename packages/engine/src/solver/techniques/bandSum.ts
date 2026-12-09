import { Mark } from '../../types.js';
import type { SolverContext, Step, Technique } from '../types.js';

/** `detail.axis` values: `Step.detail` holds only numbers. */
const AXIS_ROW = 0;
const AXIS_COL = 1;
const MIN_BAND_LENGTH = 2;

/**
 * T6 (experimental, off by default): for a band of consecutive rows (or columns) `[from..to]`,
 * the band's targets add up to `Σ kept × w`, where `w` is how many cells of a piece lie inside
 * the band.
 * Used like a weighted window (PLAN.md §4 T6): the unknown pieces are grouped by weight, and a
 * group is decided when it holds 0 (or all) kept pieces in every count vector that adds up to
 * `R`, the weight still to be kept. Bands are tried per axis (rows first), shortest first, then
 * by start.
 */
export const bandSum: Technique = {
  id: 'band-sum',
  level: 4,
  find: findBandSum,
};

interface Band {
  axis: number;
  /** First and last line index within the axis, 0-based and inclusive. */
  from: number;
  to: number;
}

/** Unknown pieces of a band that have the same number of cells inside the band. */
interface WeightGroup {
  weight: number;
  pieces: number[];
}

/** The fewest and most kept pieces per group over every feasible count vector. */
interface GroupBounds {
  min: number[];
  max: number[];
}

function findBandSum(ctx: SolverContext): Step | null {
  const { size } = ctx.board.puzzle;
  for (const axis of [AXIS_ROW, AXIS_COL]) {
    for (let length = MIN_BAND_LENGTH; length <= size; length++) {
      for (let from = 0; from + length <= size; from++) {
        const step = analyseBand(ctx, { axis, from, to: from + length - 1 });
        if (step) {
          return step;
        }
      }
    }
  }
  return null;
}

function analyseBand(ctx: SolverContext, band: Band): Step | null {
  const lines = bandLineIds(ctx, band);
  const { remaining, groups } = weighBand(ctx, lines);
  const bounds = findGroupBounds(groups, remaining);
  if (!bounds) {
    return null;
  }
  const decisions = decideGroups(groups, bounds);
  if (decisions.length === 0) {
    return null;
  }
  return {
    technique: 'band-sum',
    level: 4,
    lines,
    decisions,
    detail: {
      from: band.from,
      to: band.to,
      axis: band.axis,
      remaining,
      weights: groups.map(({ weight }) => weight),
      groupSizes: groups.map(({ pieces }) => pieces.length),
      groupPieces: groups.flatMap(({ pieces }) => pieces),
      groupMin: bounds.min,
      groupMax: bounds.max,
    },
  };
}

/** Rows are line ids `0..N−1`, columns `N..2N−1` (PLAN.md §3.1). */
function bandLineIds(ctx: SolverContext, { axis, from, to }: Band): number[] {
  const offset = axis === AXIS_ROW ? 0 : ctx.board.puzzle.size;
  return Array.from({ length: to - from + 1 }, (_, index) => offset + from + index);
}

/**
 * `remaining` (R) = Σ band targets − Σ weight of kept pieces; the unknown pieces grouped by
 * weight, ascending, each group's pieces ascending.
 */
function weighBand(
  ctx: SolverContext,
  lines: readonly number[],
): { remaining: number; groups: WeightGroup[] } {
  const weightOf = new Map<number, number>();
  for (const lineId of lines) {
    const lineWeights = ctx.board.lineWeights[lineId]!;
    for (const [index, piece] of ctx.board.linePieces[lineId]!.entries()) {
      weightOf.set(piece, (weightOf.get(piece) ?? 0) + lineWeights[index]!);
    }
  }
  let remaining = lines.reduce((sum, lineId) => sum + ctx.target[lineId]!, 0);
  const piecesByWeight = new Map<number, number[]>();
  for (const [piece, weight] of [...weightOf.entries()].sort(([a], [b]) => a - b)) {
    const mark = ctx.marks[piece];
    if (mark === Mark.KEPT) {
      remaining -= weight;
    } else if (mark === Mark.UNKNOWN) {
      piecesByWeight.set(weight, [...(piecesByWeight.get(weight) ?? []), piece]);
    }
  }
  const groups = [...piecesByWeight.entries()]
    .sort(([a], [b]) => a - b)
    .map(([weight, pieces]) => ({ weight, pieces }));
  return { remaining, groups };
}

/**
 * For each group, the feasible kept counts `x` are those where the other groups can make up
 * `remaining − weight × x` exactly. Returns null when no count vector adds up to `remaining`.
 */
function findGroupBounds(groups: readonly WeightGroup[], remaining: number): GroupBounds | null {
  if (remaining < 0) {
    return null;
  }
  const min: number[] = [];
  const max: number[] = [];
  for (const [index, { weight, pieces }] of groups.entries()) {
    const reachable = reachableSums(
      groups.filter((_, other) => other !== index),
      remaining,
    );
    const feasibleCounts = Array.from({ length: pieces.length + 1 }, (_, count) => count).filter(
      (count) => weight * count <= remaining && reachable[remaining - weight * count]!,
    );
    if (feasibleCounts.length === 0) {
      return null;
    }
    min.push(feasibleCounts[0]!);
    max.push(feasibleCounts.at(-1)!);
  }
  return { min, max };
}

/** `reachable[sum]`: some choice of kept counts in `groups` has exactly this total weight. */
function reachableSums(groups: readonly WeightGroup[], limit: number): boolean[] {
  let reachable = new Array<boolean>(limit + 1).fill(false);
  reachable[0] = true;
  for (const { weight, pieces } of groups) {
    const next = new Array<boolean>(limit + 1).fill(false);
    for (let sum = 0; sum <= limit; sum++) {
      if (!reachable[sum]) {
        continue;
      }
      for (let count = 0; count <= pieces.length && sum + weight * count <= limit; count++) {
        next[sum + weight * count] = true;
      }
    }
    reachable = next;
  }
  return reachable;
}

function decideGroups(
  groups: readonly WeightGroup[],
  bounds: GroupBounds,
): { piece: number; value: Mark }[] {
  const decisions: { piece: number; value: Mark }[] = [];
  for (const [index, { pieces }] of groups.entries()) {
    if (bounds.max[index] === 0) {
      decisions.push(...pieces.map((piece) => ({ piece, value: Mark.REMOVED })));
    } else if (bounds.min[index] === pieces.length) {
      decisions.push(...pieces.map((piece) => ({ piece, value: Mark.KEPT })));
    }
  }
  return decisions.sort((a, b) => a.piece - b.piece);
}
