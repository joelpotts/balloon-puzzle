import type { Mark } from '@game/engine';
import type { Component } from 'vue';

/** Props every theme's `PieceSkin` component accepts (PLAN §6.8). */
export interface PieceSkinProps {
  width: number;
  height: number;
  state: Mark;
  /** Index into the theme palette (`pieceId % palette.length`). Decorative only. */
  paletteIndex: number;
  highlighted: boolean;
  /** True while the piece's button has keyboard focus. The parent draws the focus ring itself. */
  focused: boolean;
  /** True when the piece is marked wrongly (shown by a hint or a check). */
  mistake: boolean;
}

/** Vocabulary a theme supplies; core components never hard-code these words. */
export interface ThemeStrings {
  piece: string;
  pieces: string;
  remove: string;
  removed: string;
  keep: string;
  kept: string;
  appTitle: string;
  /** Visually hidden instructions read when the board gets focus (BP-26). */
  boardInstructions: string;
  /** Marks the current daily streak, e.g. a flame (BP-30). Decorative: the count is also written out. */
  streakGlyph: string;
}

/** Glyphs used in the share text. */
export interface ThemeShareGlyphs {
  solved: string;
  unsolved: string;
  hint: string;
}

/** A theme: plain data plus one component (PLAN §6.8). */
export interface Theme {
  id: string;
  name: string;
  strings: ThemeStrings;
  /** CSS custom properties applied to `:root`, e.g. `--board-bg`. */
  tokens: Record<string, string>;
  PieceSkin: Component<PieceSkinProps>;
  /** App mark shown in the top bar: an inline SVG that takes its colours from theme tokens. */
  logo: Component;
  /** Optional decoration shown inside the win dialog (confetti, a sound); takes no props. */
  WinEffect?: Component;
  /** Decorative fill colours, picked by `pieceId % palette.length`. */
  palette: string[];
  removeAnimationMs: number;
  /** URLs of self-hosted sound assets. */
  sounds?: { remove?: string; keep?: string; win?: string };
  shareGlyphs: ThemeShareGlyphs;
}
