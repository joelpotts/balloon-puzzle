import type { Tier } from '../types.js';

const ALL_TIERS: readonly Tier[] = Object.freeze(['easy', 'medium', 'hard', 'expert']);
const EASY_AND_MEDIUM: readonly Tier[] = Object.freeze(['easy', 'medium']);

/**
 * Size → the tiers the UI may offer, from the BP-21 calibration (docs/calibration.md). A
 * combination is offered when 300 of 300 `stats` samples hit the tier, the median attempt count
 * is at most 200 (so a seed fails within the 2000 default attempts less than 0.1 % of the time)
 * and the PLAN.md §3.10 timings hold. 5×5 hard and expert miss that, sizes outside 5–12 are not
 * offered at all. Frozen: it is public, and changing it is a `GENERATOR_VERSION` matter.
 */
export const OFFERED: Readonly<Record<number, readonly Tier[]>> = Object.freeze({
  5: EASY_AND_MEDIUM,
  6: ALL_TIERS,
  7: ALL_TIERS,
  8: ALL_TIERS,
  9: ALL_TIERS,
  10: ALL_TIERS,
  11: ALL_TIERS,
  12: ALL_TIERS,
});

/** True when the UI may offer generating a `size`×`size` puzzle of this tier (see `OFFERED`). */
export function isOffered(size: number, tier: Tier): boolean {
  return OFFERED[size]?.includes(tier) ?? false;
}
