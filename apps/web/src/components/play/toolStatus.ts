import type { ThemeStrings } from '../../themes/types';
import type { PieceAction } from '../board/pieceAction';

/** "pop" becomes "Pop". */
export function capitalise(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/**
 * What the status line says after the tool changes, e.g. "Tool: Pop. Long-press keeps." The
 * other action is the long-press, so it is named in the theme's words (PLAN §6.4).
 */
export function toolStatus(tool: PieceAction, strings: ThemeStrings): string {
  const [name, other] =
    tool === 'primary' ? [strings.remove, strings.keep] : [strings.keep, strings.remove];
  return `Tool: ${capitalise(name)}. Long-press ${other}s.`;
}
