import type { Tier } from '@game/engine';

/**
 * Whether free play offers this size and difficulty together.
 * TODO(BP-21): use isOffered from @game/engine; until then every combination is allowed.
 */
export function isOffered(size: number, tier: Tier): boolean {
  void size;
  void tier;
  return true;
}
