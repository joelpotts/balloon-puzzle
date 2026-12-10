import { dailyNumber, dailyParams } from '@game/engine';
import type { Tier } from '@game/engine';

import { formatDailyDate } from '../../daily/formatDaily';
import type { DifficultyInfo } from '../../daily/formatDaily';

/** What the play screen's header and chips show. */
export interface PlayHeading {
  /** The small uppercase line: "Daily #4" or "Puzzle". */
  label: string;
  /** The `h1`: the daily's short date ("Thu 10 Dec") or the size ("8×8"). */
  title: string;
  /** Feeds the size and difficulty chip. */
  difficulty: DifficultyInfo;
}

/** The header texts for a daily (`dailyDate` set) or for a generated or shared puzzle. */
export function playHeading(
  dailyDate: string | null,
  size: number,
  /** The tier the analysis found; only used outside dailies, which have a scheduled tier. */
  analysedTier: Tier | 'unrated' | null,
): PlayHeading {
  if (dailyDate !== null) {
    return {
      label: `Daily #${dailyNumber(dailyDate)}`,
      title: formatDailyDate(dailyDate),
      difficulty: dailyParams(dailyDate),
    };
  }
  return { label: 'Puzzle', title: `${size}×${size}`, difficulty: { size, tier: analysedTier } };
}
