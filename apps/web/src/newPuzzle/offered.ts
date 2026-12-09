import { isOffered as engineIsOffered } from '@game/engine';
import type { Tier } from '@game/engine';

/**
 * Whether free play offers this size and difficulty together (the engine's calibrated `OFFERED`
 * table, BP-21). Kept as the one place the UI asks, so tests can mock it.
 */
export function isOffered(size: number, tier: Tier): boolean {
  return engineIsOffered(size, tier);
}
