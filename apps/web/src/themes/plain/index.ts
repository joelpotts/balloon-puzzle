import type { Theme } from '../types';

import { PLAIN_PALETTE } from './palette';
import PieceSkin from './PieceSkin.vue';
import PlainLogo from './PlainLogo.vue';

/** Neutral default theme: rounded rectangles and plain words. */
export const plainTheme: Theme = {
  id: 'plain',
  name: 'Plain',
  strings: {
    piece: 'piece',
    pieces: 'pieces',
    remove: 'remove',
    removed: 'removed',
    keep: 'keep',
    kept: 'kept',
    appTitle: 'Balloons',
    boardInstructions:
      'Use the arrow keys to move between pieces. Space or Enter removes a piece or puts it back. K or full stop marks a piece as kept. Backspace clears a piece. Tab leaves the board for the list of clues. Press question mark for all keyboard shortcuts.',
    streakGlyph: '🔥',
  },
  tokens: {
    '--color-accent': '#858585',
    // Legacy: pages not yet moved to the new controls (BP-43 onwards) still read --accent.
    // It stays dark enough for light text and outlines on paper. Remove it with the last page.
    '--accent': '#1d4ed8',
    '--board-bg': 'var(--color-paper)',
    // Corner radius of a piece body and of the overlays that follow its shape (BP-44).
    '--piece-radius': '3px',
  },
  logo: PlainLogo,
  PieceSkin,
  palette: PLAIN_PALETTE,
  removeAnimationMs: 120,
  shareGlyphs: { solved: '■', unsolved: '□', hint: '?' },
};
