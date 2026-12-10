import type { Theme } from '../types';

import BalloonLogo from './BalloonLogo.vue';
import BalloonSkin from './BalloonSkin.vue';
import { BALLOONS_PALETTE } from './palette';
import WinConfetti from './WinConfetti.vue';

/**
 * The default theme: inflated balloons that burst when removed.
 * Contrast (WCAG) on the paper board: `--piece-stroke` 14.7:1, clue text `--clue-ok` 7.1:1 and
 * `--clue-bad` 6.5:1. `--color-accent` is checked in `accentContrast.test.ts`.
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
    '--color-accent': '#ff4f8b',
    // Legacy: pages not yet moved to the new controls (BP-43 onwards) still read --accent.
    // It stays dark enough for light text and outlines on paper. Remove it with the last page.
    '--accent': '#1d4ed8',
    '--board-bg': 'var(--color-paper)',
    '--piece-stroke': '#1f2937',
    '--clue-ok': '#166534',
    '--clue-bad': '#b91c1c',
  },
  logo: BalloonLogo,
  PieceSkin: BalloonSkin,
  WinEffect: WinConfetti,
  palette: BALLOONS_PALETTE,
  removeAnimationMs: 450,
  shareGlyphs: { solved: '🎈', unsolved: '⬜', hint: '💡' },
};
