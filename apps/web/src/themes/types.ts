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
  focused: boolean;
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
  /** Decorative fill colours, picked by `pieceId % palette.length`. */
  palette: string[];
  removeAnimationMs: number;
  /** URLs of self-hosted sound assets. */
  sounds?: { remove?: string; keep?: string; win?: string };
  shareGlyphs: ThemeShareGlyphs;
}
