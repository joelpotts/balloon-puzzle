import type { Theme } from '../types';

import BalloonLogo from './BalloonLogo.vue';
import BalloonSkin from './BalloonSkin.vue';
import CreatingBalloons from './CreatingBalloons.vue';
import { BALLOONS_PALETTE } from './palette';
import StreakBalloon from './StreakBalloon.vue';
import WinConfetti from './WinConfetti.vue';

/**
 * The default theme: inflated balloons that burst when removed. The balloon body is filled with
 * `--color-accent`; its contrast on paper is checked in `accentContrast.test.ts`.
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
      'Tab leaves the board for the controls. Press question mark for all keyboard shortcuts.',
    streakGlyph: '🔥',
  },
  tokens: {
    '--color-accent': '#ff4f8b',
    // Legacy: pages not yet moved to the new controls (BP-43 onwards) still read --accent.
    // It stays dark enough for light text and outlines on paper. Remove it with the last page.
    '--accent': '#1d4ed8',
    '--board-bg': 'var(--color-paper)',
    // Corner radius of a piece body and of the overlays that follow its shape (BP-44).
    '--piece-radius': '999px',
  },
  logo: BalloonLogo,
  PieceSkin: BalloonSkin,
  WinEffect: WinConfetti,
  StreakIllustration: StreakBalloon,
  CreatingIllustration: CreatingBalloons,
  palette: BALLOONS_PALETTE,
  removeAnimationMs: 450,
  shareGlyphs: { solved: '🎈', unsolved: '⬜', hint: '💡' },
};
