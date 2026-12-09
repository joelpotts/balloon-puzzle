import type { Generated, RejectionReason, TechniqueId } from '@game/engine';

import { TECHNIQUES_IN_ORDER, techniqueShortName } from './report.js';

const PERCENT = 100;
const MS_PER_SECOND = 1000;
/** Percentages in the JSON output keep one decimal. */
const PERCENT_DECIMALS = 1;

/** One `generate` call measured by `stats`. */
export interface StatsSample {
  /** Wall time of the call, measured by the CLI. */
  timeMs: number;
  /** Attempts used: the successful attempt, or every allowed attempt when generation failed. */
  attempts: number;
  /** The result when generation succeeded. */
  generated?: Generated;
}

/** p50, p95 and max of a measured value. */
export interface Spread {
  p50: number;
  p95: number;
  max: number;
}

/** p10, p50 and p90 of the scores. */
export interface ScoreSpread {
  p10: number;
  p50: number;
  p90: number;
}

/** What `stats` reports (PLAN.md §5). Everything but `timeMs` is the same for the same seed. */
export interface StatsSummary {
  samples: number;
  /** Samples that produced a puzzle of the requested tier (and score band). */
  hits: number;
  hitRatePercent: number;
  attempts: Spread;
  timeMs: Spread;
  /** Share of all attempts of the successful samples whose candidate was unique without repair. */
  uniqueFirstTryPercent: number;
  /** Share of those attempts whose candidate became unique after merging. */
  repairedPercent: number;
  /** Share of those attempts rejected because the logical solver got stuck. */
  rejectedUnratedPercent: number;
  /** Rejections of the successful samples, summed by reason. */
  rejections: Record<RejectionReason, number>;
  /** `null` when no sample succeeded. */
  score: ScoreSpread | null;
  /** Share of the generated puzzles that use each technique at least once, in registry order. */
  techniqueUsePercent: Partial<Record<TechniqueId, number>>;
}

/**
 * Nearest-rank percentile of numbers sorted ascending: the smallest value with at least
 * `percent` % of the values at or below it.
 * @throws RangeError if `sortedValues` is empty.
 */
export function percentile(sortedValues: readonly number[], percent: number): number {
  if (sortedValues.length === 0) {
    throw new RangeError('percentile: no values');
  }
  const rank = Math.max(1, Math.ceil((percent / PERCENT) * sortedValues.length));
  return sortedValues[rank - 1] ?? sortedValues[sortedValues.length - 1] ?? 0;
}

/**
 * Sums up the measured samples of one size and tier.
 * @throws RangeError if `samples` is empty.
 */
export function summarizeSamples(samples: readonly StatsSample[]): StatsSummary {
  if (samples.length === 0) {
    throw new RangeError('summarizeSamples: no samples');
  }
  const generated = samples.flatMap((sample) => (sample.generated ? [sample.generated] : []));
  const debugs = generated.flatMap((item) => (item.debug ? [item.debug] : []));
  const attemptsOfHits = sum(generated.map((item) => item.attempts));
  const rejections = sumRejections(debugs.map((debug) => debug.rejections));
  return {
    samples: samples.length,
    hits: generated.length,
    hitRatePercent: roundPercent(generated.length, samples.length),
    attempts: spreadOf(samples.map((sample) => sample.attempts)),
    timeMs: spreadOf(samples.map((sample) => Math.round(sample.timeMs))),
    uniqueFirstTryPercent: roundPercent(
      sum(debugs.map((debug) => debug.uniqueFirstTry)),
      attemptsOfHits,
    ),
    repairedPercent: roundPercent(
      sum(debugs.map((debug) => debug.uniqueAfterRepair)),
      attemptsOfHits,
    ),
    rejectedUnratedPercent: roundPercent(rejections.unrated, attemptsOfHits),
    rejections,
    score: scoreSpreadOf(generated.map((item) => item.grade.score)),
    techniqueUsePercent: techniqueUseOf(generated),
  };
}

/** The text form of a summary, laid out as in PLAN.md §5. */
export function formatStatsText(summary: StatsSummary): string {
  const { attempts, timeMs, score } = summary;
  const techniqueUse = Object.entries(summary.techniqueUsePercent)
    .map(([technique, percent]) => `${techniqueShortName(technique as TechniqueId)} ${percent}`)
    .join(', ');
  return [
    `tier hit rate: ${summary.hitRatePercent.toFixed(1)}% (${summary.hits}/${summary.samples})`,
    `attempts:  p50 ${attempts.p50}   p95 ${attempts.p95}   max ${attempts.max}`,
    `time:      p50 ${formatDuration(timeMs.p50)}  p95 ${formatDuration(timeMs.p95)}  max ${formatDuration(timeMs.max)}`,
    `uniqueness first-try: ${Math.round(summary.uniqueFirstTryPercent)}%   repaired: ${Math.round(summary.repairedPercent)}%   rejected unrated: ${Math.round(summary.rejectedUnratedPercent)}%`,
    score
      ? `score:     p10 ${score.p10}  p50 ${score.p50}  p90 ${score.p90}`
      : 'score:     none (no puzzle generated)',
    `technique use (% of puzzles): ${techniqueUse === '' ? 'none' : techniqueUse}`,
  ].join('\n');
}

/** `210 ms` below one second, `1.1 s` from one second up. */
export function formatDuration(timeMs: number): string {
  if (timeMs < MS_PER_SECOND) {
    return `${Math.round(timeMs)} ms`;
  }
  return `${(timeMs / MS_PER_SECOND).toFixed(1)} s`;
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function roundPercent(part: number, whole: number): number {
  if (whole === 0) {
    return 0;
  }
  return Number(((part / whole) * PERCENT).toFixed(PERCENT_DECIMALS));
}

function spreadOf(values: readonly number[]): Spread {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    p50: percentile(sorted, 50),
    p95: percentile(sorted, 95),
    max: sorted[sorted.length - 1] ?? 0,
  };
}

function scoreSpreadOf(scores: readonly number[]): ScoreSpread | null {
  if (scores.length === 0) {
    return null;
  }
  const sorted = [...scores].sort((a, b) => a - b);
  return { p10: percentile(sorted, 10), p50: percentile(sorted, 50), p90: percentile(sorted, 90) };
}

function sumRejections(
  all: readonly Record<RejectionReason, number>[],
): Record<RejectionReason, number> {
  const total: Record<RejectionReason, number> = {
    searchLimit: 0,
    noMerge: 0,
    repairsExhausted: 0,
    unrated: 0,
    tierMiss: 0,
    scoreMiss: 0,
  };
  for (const rejections of all) {
    for (const reason of Object.keys(total) as RejectionReason[]) {
      total[reason] += rejections[reason];
    }
  }
  return total;
}

function techniqueUseOf(generated: readonly Generated[]): Partial<Record<TechniqueId, number>> {
  const use: Partial<Record<TechniqueId, number>> = {};
  for (const technique of TECHNIQUES_IN_ORDER) {
    const using = generated.filter((item) => (item.grade.techniqueCounts[technique] ?? 0) > 0);
    if (using.length > 0) {
      use[technique] = Math.round((using.length / generated.length) * PERCENT);
    }
  }
  return use;
}
