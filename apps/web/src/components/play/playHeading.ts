import { dailyNumber, dailyParams } from '@game/engine';
import type { Tier } from '@game/engine';

import {
  difficultyDescription,
  difficultyLabel,
  formatDailyDate,
  formatWeekdayDate,
} from '../../daily/formatDaily';
import type { DifficultyInfo } from '../../daily/formatDaily';

/** What the play screen's header and chips show. */
export interface PlayHeading {
  /** The small uppercase line: "Daily #4" or "Puzzle". */
  label: string;
  /** The `h1`: the daily's short date ("Thu 10 Dec") or the size ("8×8"). */
  title: string;
  /** The `h1` on desktop: the daily's weekday and date ("Thursday 10 Dec"), or the size. */
  desktopTitle: string;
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
      desktopTitle: formatWeekdayDate(dailyDate),
      difficulty: dailyParams(dailyDate),
    };
  }
  const title = `${size}×${size}`;
  return { label: 'Puzzle', title, desktopTitle: title, difficulty: { size, tier: analysedTier } };
}

/** The desktop meta line, as written and as spoken (the spoken one reads "+" as "harder half"). */
export interface PlayMeta {
  text: string;
  spoken: string;
}

/** "Daily #4 · 8×8 · Medium+ · 1-day streak": the label, the difficulty and, for dailies, the streak. */
export function playMeta(heading: PlayHeading, streak: number | null): PlayMeta {
  const streakText = streak === null ? [] : [`${streak}-day streak`];
  return {
    text: [heading.label, difficultyLabel(heading.difficulty), ...streakText].join(' · '),
    spoken: [heading.label, difficultyDescription(heading.difficulty), ...streakText].join(', '),
  };
}
