import type { Theme } from '../types';

import BubbleSkin from './BubbleSkin.vue';
import { BUBBLE_PALETTE } from './palette';

/**
 * A second, minimal theme that proves the theme seam (PLAN §6.8): translucent rounded squares
 * that are pressed flat. It has no sounds and no win effect.
 */
export const bubblewrapTheme: Theme = {
  id: 'bubblewrap',
  name: 'Bubble wrap',
  strings: {
    piece: 'bubble',
    pieces: 'bubbles',
    remove: 'press',
    removed: 'pressed',
    keep: 'keep',
    kept: 'kept',
    appTitle: 'Balloons',
    boardInstructions:
      'Use the arrow keys to move between bubbles. Space or Enter presses a bubble or puts it back. ' +
      'K or full stop marks a bubble as kept. Backspace clears a bubble. ' +
      'Tab leaves the board for the list of clues. Press question mark for all keyboard shortcuts.',
    streakGlyph: '🔥',
  },
  tokens: {
    '--page-bg': '#f0fdfa',
    '--page-fg': '#134e4a',
    '--accent': '#0f766e',
    '--board-bg': '#cffafe',
    '--piece-stroke': '#134e4a',
    '--clue-ok': '#166534',
    '--clue-bad': '#b91c1c',
  },
  PieceSkin: BubbleSkin,
  palette: BUBBLE_PALETTE,
  removeAnimationMs: 200,
  shareGlyphs: { solved: '🫧', unsolved: '⬜', hint: '💡' },
};
