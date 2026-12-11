import { difficultyLabel } from '../../daily/formatDaily';
import type { PlayHeading } from './playHeading';

/**
 * The win sheet's meta line: "Daily #4 · Thu 10 Dec · 8×8 · Medium+" for a daily, and
 * "8×8 · Medium" (or just "8×8" while the tier is unknown) for any other puzzle.
 */
export function winMeta(heading: PlayHeading, isDaily: boolean): string {
  const difficulty = difficultyLabel(heading.difficulty);
  return isDaily ? `${heading.label} · ${heading.title} · ${difficulty}` : difficulty;
}
