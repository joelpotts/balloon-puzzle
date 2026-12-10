import { dailyParams } from '@game/engine';
import { onScopeDispose, ref } from 'vue';
import type { Ref } from 'vue';

import { buildDailyShare } from '../share/dailyShare';
import { shareText } from '../share/shareText';
import { useDailyStore } from '../stores/dailyStore';
import { useGameStore } from '../stores/gameStore';
import { useAnnouncer } from './useAnnouncer';
import { useTheme } from './useTheme';

/** The confirmation shown and announced after the text reaches the clipboard. */
export const COPIED_MESSAGE = 'Copied!';

/** The confirmation after a puzzle link reaches the clipboard. */
export const LINK_COPIED_MESSAGE = 'Link copied!';

/** How long the visible "Copied!" note stays on screen. */
export const NOTICE_MS = 2000;

/** What {@link useShare} returns. */
export interface UseShare {
  /** Text the player must copy by hand, because neither sharing nor copying worked. */
  manualText: Ref<string | null>;
  /** A short visible confirmation, cleared after {@link NOTICE_MS}. */
  notice: Ref<string | null>;
  /** Shares the current puzzle's link: a daily's `#/daily/<date>` or a code's `#/p/<code>`. */
  sharePuzzle: () => Promise<void>;
  /** Shares the spoiler-free result of the solved daily being played. */
  shareDailyResult: () => Promise<void>;
  /** Closes the manual-copy dialog. */
  closeManual: () => void;
}

/** The app's page without its hash, e.g. `https://example.org/`. */
function pageBaseUrl(): string {
  return `${location.origin}${location.pathname}`;
}

/**
 * Share actions for the play screen (PLAN §6.10). Each one goes through `shareText`: a
 * "Copied!" confirmation on success, or the text in `manualText` when the player must copy it.
 */
export function useShare(): UseShare {
  const game = useGameStore();
  const daily = useDailyStore();
  const { theme } = useTheme();
  const { announce } = useAnnouncer();
  const manualText = ref<string | null>(null);
  const notice = ref<string | null>(null);
  let noticeTimer: ReturnType<typeof setTimeout> | undefined;

  function showCopied(message: string): void {
    notice.value = message;
    announce(message);
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => {
      notice.value = null;
      noticeTimer = undefined;
    }, NOTICE_MS);
  }

  async function deliver(text: string, copiedMessage: string): Promise<void> {
    const outcome = await shareText(text);
    if (outcome === 'copied') {
      showCopied(copiedMessage);
    } else if (outcome === 'manual') {
      manualText.value = text;
    }
  }

  async function sharePuzzle(): Promise<void> {
    const { source } = game;
    if (source === null) {
      return;
    }
    const link =
      source.kind === 'daily'
        ? `${pageBaseUrl()}#/daily/${source.date}`
        : `${pageBaseUrl()}#/p/${source.code}`;
    await deliver(link, LINK_COPIED_MESSAGE);
  }

  async function shareDailyResult(): Promise<void> {
    const { source } = game;
    if (source?.kind !== 'daily') {
      return;
    }
    const result = daily.results[source.date];
    if (result?.solved !== true) {
      return;
    }
    await deliver(
      buildDailyShare({
        date: source.date,
        result,
        params: dailyParams(source.date),
        results: daily.results,
        theme: theme.value,
        dailyUrl: `${pageBaseUrl()}#/daily`,
      }),
      COPIED_MESSAGE,
    );
  }

  function closeManual(): void {
    manualText.value = null;
  }

  onScopeDispose(() => {
    clearTimeout(noticeTimer);
  });

  return { manualText, notice, sharePuzzle, shareDailyResult, closeManual };
}
