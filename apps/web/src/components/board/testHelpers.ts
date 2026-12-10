import { createPinia } from 'pinia';
import { ref } from 'vue';
import type { Ref } from 'vue';

import { Mark, buildBoard, decodeCode } from '@game/engine';
import type { Board, Marks } from '@game/engine';

import { THEME_KEY } from '../../composables/useTheme';
import { plainTheme } from '../../themes/plain';
import type { Theme } from '../../themes/types';

/** The PLAN §3.3 5×5 example. */
export const EXAMPLE5_CODE = 'AQUFEBEAGACANCFCNDIt';

/**
 * Mount option that provides the plain theme, as `ThemeProvider` would, and the settings store
 * that `PieceView` reads for reduced motion.
 */
export const themeGlobal = {
  provide: { [THEME_KEY as symbol]: ref<Theme | null>(plainTheme) } as Record<
    symbol,
    Ref<Theme | null>
  >,
  plugins: [createPinia()],
};

/** Decodes a share code into a board; fails the test if the code is bad. */
export function boardFromCode(code: string): Board {
  const decoded = decodeCode(code);
  if (!decoded.ok) {
    throw new Error(`Bad test code: ${decoded.error.message}`);
  }
  return buildBoard(decoded.value);
}

/** Marks from a string like "1201…" (0 unknown, 1 removed, 2 kept), one digit per piece. */
export function marksFromDigits(digits: string): Marks {
  const byDigit = [Mark.UNKNOWN, Mark.REMOVED, Mark.KEPT];
  return [...digits].map((digit) => byDigit[Number(digit)] ?? Mark.UNKNOWN);
}

/** The item at an index; throws (a test bug) when there is none. */
export function nth<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) {
    throw new Error(`No item at index ${index}`);
  }
  return item;
}
