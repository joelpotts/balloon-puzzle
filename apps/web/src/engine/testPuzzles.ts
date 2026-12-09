import { encodeCode } from '@game/engine';

const SIZE = 3;

/**
 * The share code of a 3×3 board of nine 1×1 pieces whose row and column targets are all 1.
 * Its solutions are the six permutation matrices, so it is valid but not unique.
 * (A 2×2 board would be smaller, but the engine accepts sizes 3..15 only.) For tests only.
 */
export function nonUniqueCode(): string {
  const pieces = Array.from({ length: SIZE * SIZE }, (_, id) => ({
    id,
    row: Math.floor(id / SIZE),
    col: id % SIZE,
    width: 1,
    height: 1,
  }));
  const targets = Array.from({ length: SIZE }, () => 1);
  return encodeCode({ size: SIZE, pieces, rowTargets: targets, colTargets: [...targets] });
}
