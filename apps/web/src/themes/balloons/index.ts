import type { Theme } from '../types';

import BalloonSkin from './BalloonSkin.vue';
import { BALLOONS_PALETTE } from './palette';
import WinConfetti from './WinConfetti.vue';

/**
 * The default theme: inflated balloons that burst when removed.
 * Contrast (WCAG): `--piece-stroke` 12.0:1 and `--accent` 5.5:1 on `--board-bg`; clue text
 * `--clue-ok` 5.8:1 and `--clue-bad` 5.3:1 on `--board-bg`, 6.8:1 and 6.2:1 on `--page-bg`.
 */
export const balloonsTheme: Theme = {
  id: 'balloons',
  name: 'Balloons',
  strings: {
    piece: 'balloon',
    pieces: 'balloons',
    remove: 'pop',
    removed: 'popped',
    keep: 'keep',
    kept: 'kept',
    appTitle: 'Balloons',
    boardInstructions:
      'Use the arrow keys to move between balloons. Space or Enter pops a balloon or puts it back. ' +
      'K or full stop marks a balloon as kept. Backspace clears a balloon. ' +
      'Tab leaves the board for the list of clues. Press question mark for all keyboard shortcuts.',
    streakGlyph: '🔥',
  },
  tokens: {
    '--page-bg': '#f8fafc',
    '--page-fg': '#111827',
    '--accent': '#1d4ed8',
    '--board-bg': '#dbeafe',
    '--piece-stroke': '#1f2937',
    '--clue-ok': '#166534',
    '--clue-bad': '#b91c1c',
  },
  PieceSkin: BalloonSkin,
  WinEffect: WinConfetti,
  palette: BALLOONS_PALETTE,
  removeAnimationMs: 450,
  shareGlyphs: { solved: '🎈', unsolved: '⬜', hint: '💡' },
};
