import { grade } from '../grader.js';
import type { Grade } from '../grader.js';
import { createRng } from '../rng.js';
import type { Rng } from '../rng.js';
import { countSolutions } from '../solver/complete.js';
import type { Puzzle, Result, Solution, Tier } from '../types.js';
import { fail, ok } from '../util/result.js';
import { GENERATOR_VERSION } from '../version.js';
import { buildCandidate } from './candidate.js';
import type { Candidate } from './candidate.js';
import { checkGenerateInput } from './params.js';
import { PROFILES } from './profiles.js';
import type { SizeProfile } from './profiles.js';
import { repairByMerge } from './repair.js';
import { randomTiling } from './tiling.js';

const DEFAULT_MAX_ATTEMPTS = 2000;
const PERCENT = 100;
/** Two solutions are enough to prove a candidate ambiguous. */
const SOLUTION_LIMIT = 2;

/** What to generate. See PLAN.md §3.2. */
export interface GenerateParams {
  /** N, the grid is N×N: 3..15. */
  size: number;
  tier: Tier;
  /** Lowest accepted grade score, inclusive (a band inside the tier, used by the daily). */
  minScore?: number;
  /** Highest accepted grade score, inclusive. */
  maxScore?: number;
  /** Replaces the tier's default size profile. */
  profile?: SizeProfile;
  /** Attempts before giving up with `GENERATION_FAILED`. Default 2000. */
  maxAttempts?: number;
}

/** Callbacks that let a caller follow or cancel a long generation. */
export interface GenerateHooks {
  /** Checked before every attempt; returning true stops with `ABORTED`. */
  shouldAbort?: () => boolean;
  /** Called with the 1-based attempt number before each attempt starts. */
  onProgress?: (attempt: number) => void;
  /**
   * Called with each unique candidate the logical solver could not finish (rejected as
   * `unrated`). Calibration collects these to look for new techniques (PLAN.md §4).
   */
  onUnrated?: (puzzle: Puzzle) => void;
}

/** Why an attempt was thrown away. */
export type RejectionReason =
  'searchLimit' | 'noMerge' | 'repairsExhausted' | 'unrated' | 'tierMiss' | 'scoreMiss';

/** Generator counters for calibration (BP-21 `stats`). Not part of the puzzle. */
export interface GenerateDebug {
  /** Candidates that were unique before any repair. */
  uniqueFirstTry: number;
  /** Candidates that became unique after at least one merge. */
  uniqueAfterRepair: number;
  /** Merges applied over all attempts. */
  repairs: number;
  /** Thrown-away attempts by reason. */
  rejections: Record<RejectionReason, number>;
}

/** A generated puzzle with its unique solution and grade. */
export interface Generated {
  puzzle: Puzzle;
  solution: Solution;
  grade: Grade;
  /** The 1-based attempt that succeeded. */
  attempts: number;
  seed: string;
  generatorVersion: number;
  debug?: GenerateDebug;
}

/** How one attempt ended. */
type AttemptOutcome =
  | { kind: 'accepted'; candidate: Candidate; grade: Grade }
  | { kind: 'rejected'; reason: RejectionReason };

/** Everything an attempt needs besides its rng; fixed for the whole `generate` call. */
interface AttemptSetup {
  size: number;
  tier: Tier;
  profile: SizeProfile;
  minScore: number;
  maxScore: number;
  debug: GenerateDebug;
  onUnrated: ((puzzle: Puzzle) => void) | undefined;
}

/**
 * Generates a puzzle with exactly one solution that the logical solver finishes and that grades
 * as the requested tier (and score band). The same seed, params and `GENERATOR_VERSION` always
 * give the same puzzle. See PLAN.md §3.7.
 *
 * Errors: `BAD_PARAMS` (size outside 3..15, unknown tier, `minScore > maxScore`, bad seed,
 * bad `maxAttempts` or profile), `ABORTED` (`shouldAbort` returned true) and
 * `GENERATION_FAILED` (no attempt succeeded; the message lists the reasons).
 */
export function generate(
  seed: string,
  params: GenerateParams,
  hooks: GenerateHooks = {},
): Result<Generated> {
  const input = checkGenerateInput(seed, params);
  if (!input.ok) {
    return input;
  }
  const { size, tier } = params;
  const setup: AttemptSetup = {
    size,
    tier,
    profile: params.profile ?? PROFILES[tier],
    minScore: params.minScore ?? -Infinity,
    maxScore: params.maxScore ?? Infinity,
    debug: emptyDebug(),
    onUnrated: hooks.onUnrated,
  };
  const maxAttempts = params.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const rng = createRng(seed);

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (hooks.shouldAbort?.() === true) {
      return fail('ABORTED', `Generation was cancelled before attempt ${attempt}.`);
    }
    hooks.onProgress?.(attempt);
    const outcome = runAttempt(setup, rng.fork(`attempt#${attempt}`));
    if (outcome.kind === 'accepted') {
      const { board, solution } = outcome.candidate;
      return ok({
        puzzle: board.puzzle,
        solution,
        grade: outcome.grade,
        attempts: attempt,
        seed,
        generatorVersion: GENERATOR_VERSION,
        debug: setup.debug,
      });
    }
    setup.debug.rejections[outcome.reason] += 1;
  }
  return fail('GENERATION_FAILED', failureMessage(maxAttempts, setup.debug));
}

function emptyDebug(): GenerateDebug {
  return {
    uniqueFirstTry: 0,
    uniqueAfterRepair: 0,
    repairs: 0,
    rejections: {
      searchLimit: 0,
      noMerge: 0,
      repairsExhausted: 0,
      unrated: 0,
      tierMiss: 0,
      scoreMiss: 0,
    },
  };
}

function failureMessage(maxAttempts: number, debug: GenerateDebug): string {
  const reasons = Object.entries(debug.rejections)
    .filter(([, count]) => count > 0)
    .map(([reason, count]) => `${reason} ${count}`)
    .join(', ');
  const noun = maxAttempts === 1 ? 'attempt' : 'attempts';
  return `No puzzle found in ${maxAttempts} ${noun} (${reasons}).`;
}

/** One attempt: a random tiling and kept set, made unique by merging, then graded. */
function runAttempt(setup: AttemptSetup, rng: Rng): AttemptOutcome {
  const unique = makeUnique(setup, randomCandidate(setup, rng), rng);
  if (unique.kind === 'rejected') {
    return unique;
  }
  // OPEN-QUESTION Q4: contradiction (T7) is allowed for expert only; band-sum stays off (Q16).
  const result = grade(unique.candidate.board, { allowContradiction: setup.tier === 'expert' });
  if (result.tier === 'unrated') {
    setup.onUnrated?.(unique.candidate.board.puzzle);
    return { kind: 'rejected', reason: 'unrated' };
  }
  if (result.tier !== setup.tier) {
    return { kind: 'rejected', reason: 'tierMiss' };
  }
  if (result.score < setup.minScore || result.score > setup.maxScore) {
    return { kind: 'rejected', reason: 'scoreMiss' };
  }
  return { kind: 'accepted', candidate: unique.candidate, grade: result };
}

/** A random tiling with a random kept set drawn at a keep percent from the profile's range. */
function randomCandidate(setup: AttemptSetup, rng: Rng): Candidate {
  const { size, profile } = setup;
  const pieces = randomTiling(size, profile, rng.fork('tiling'));
  const keepRng = rng.fork('keep');
  const [minPercent, maxPercent] = profile.keepPercent;
  const keepPercent = minPercent + keepRng.int(maxPercent - minPercent + 1);
  // One draw per piece, in piece-id order.
  const solution = pieces.map(() => keepRng.int(PERCENT) < keepPercent);
  return buildCandidate(size, pieces, solution);
}

/**
 * Checks uniqueness and repairs by merging up to `maxRepairs` times. Rejects a candidate whose
 * search hits the node limit, that has no possible merge, or that is still ambiguous.
 */
function makeUnique(
  setup: AttemptSetup,
  start: Candidate,
  rng: Rng,
): { kind: 'unique'; candidate: Candidate } | Extract<AttemptOutcome, { kind: 'rejected' }> {
  const { profile, debug } = setup;
  let candidate = start;
  for (let repair = 0; repair <= profile.maxRepairs; repair++) {
    const search = countSolutions(candidate.board, SOLUTION_LIMIT);
    if (!search.exhausted) {
      return { kind: 'rejected', reason: 'searchLimit' };
    }
    if (search.count === 1) {
      if (repair === 0) {
        debug.uniqueFirstTry += 1;
      } else {
        debug.uniqueAfterRepair += 1;
      }
      return { kind: 'unique', candidate };
    }
    if (repair === profile.maxRepairs) {
      break;
    }
    const repaired = repairByMerge(
      candidate,
      search.solutions,
      profile,
      rng.fork(`repair#${repair}`),
    );
    if (repaired === null) {
      return { kind: 'rejected', reason: 'noMerge' };
    }
    debug.repairs += 1;
    candidate = repaired;
  }
  return { kind: 'rejected', reason: 'repairsExhausted' };
}
