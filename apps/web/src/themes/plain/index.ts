import type { Theme } from '../types';

import { PLAIN_PALETTE } from './palette';
import PieceSkin from './PieceSkin.vue';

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
    '--page-bg': '#fafafa',
    '--page-fg': '#1a1a1a',
    '--accent': '#1d4ed8',
    '--board-bg': '#e5e7eb',
    '--piece-stroke': '#1a1a1a',
    '--clue-ok': '#166534',
    '--clue-bad': '#b91c1c',
  },
  PieceSkin,
  palette: PLAIN_PALETTE,
  removeAnimationMs: 120,
  shareGlyphs: { solved: '■', unsolved: '□', hint: '?' },
};
