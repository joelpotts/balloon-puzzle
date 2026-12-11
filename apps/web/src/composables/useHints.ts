import { computed, onScopeDispose, ref, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';

import { NO_HIGHLIGHT, highlightFromStep } from '../components/board/boardHighlight';
import type { BoardHighlight } from '../components/board/boardHighlight';
import { checkToastMs, checkToastText, hintSheetText } from '../hints/hintSheetText';
import type { HintView } from '../hints/hintSheetText';
import { nextHintStep } from '../hints/nextHint';
import { decisionSummary } from '../hints/phrases';
import { useGameStore } from '../stores/gameStore';
import { useAnnouncer } from './useAnnouncer';
import { useTheme } from './useTheme';

/** What `useHints()` returns. */
export interface UseHints {
  /** The open hint, or `null`. */
  hint: Readonly<Ref<HintView | null>>;
  /** The lines and the target and involved pieces the open hint is about. */
  highlight: ComputedRef<BoardHighlight>;
  /** Pieces flagged as mistakes until the next move. */
  shownMistakes: Readonly<Ref<number[]>>;
  /** A short visible message ("No mistakes so far"), or `null`. */
  notice: Readonly<Ref<string | null>>;
  /** True while Check and Hint can run: the solution is known and the puzzle is not solved. */
  canAssist: ComputedRef<boolean>;
  check: () => void;
  requestHint: () => void;
  /** "Show me": flags the first mistake. */
  revealMistake: () => void;
  /** Applies the open step as one undoable batch. */
  applyHint: () => void;
  closeHint: () => void;
}

/**
 * The Check and Hint features (PLAN §3.9): the state behind the hint sheet, the mistake
 * flags and the toast, plus the actions that count `checksUsed` / `hintsUsed`. Everything is
 * cleared when the marks change ("until the next move"). Call once from the play view's setup.
 */
export function useHints(): UseHints {
  const game = useGameStore();
  const { strings } = useTheme();
  const { announce } = useAnnouncer();

  const hint = ref<HintView | null>(null);
  const shownMistakes = ref<number[]>([]);
  const notice = ref<string | null>(null);
  let noticeTimer: ReturnType<typeof setTimeout> | null = null;

  const canAssist = computed(() => game.solution !== null && !game.locked);
  // A revealed mistake is drawn as a mistake only (`shownMistakes`), never as a hint target.
  const highlight = computed(() =>
    game.board === null
      ? NO_HIGHLIGHT
      : highlightFromStep(game.board, game.marks, hint.value?.step ?? null),
  );

  function clearNotice(): void {
    if (noticeTimer !== null) {
      clearTimeout(noticeTimer);
      noticeTimer = null;
    }
    notice.value = null;
  }

  function showNotice(text: string, durationMs: number): void {
    clearNotice();
    notice.value = text;
    noticeTimer = setTimeout(clearNotice, durationMs);
  }

  function closeHint(): void {
    hint.value = null;
  }

  function clearAll(): void {
    closeHint();
    shownMistakes.value = [];
    clearNotice();
  }

  function check(): void {
    if (!canAssist.value) {
      return;
    }
    game.recordCheck();
    closeHint();
    const found = [...game.mistakes];
    shownMistakes.value = found;
    const text = checkToastText(found.length);
    showNotice(text, checkToastMs(found.length));
    announce(`${text}.`);
  }

  function openHint(view: HintView): void {
    const { board } = game;
    hint.value = view;
    if (board !== null) {
      const { title, body } = hintSheetText(view, board, strings.value);
      announce(`${title}. ${body}`);
    }
  }

  function requestHint(): void {
    const { board } = game;
    if (!canAssist.value || board === null) {
      return;
    }
    if (hint.value !== null) {
      // The same hint is still open: say it again without counting another request.
      openHint(hint.value);
      return;
    }
    game.recordHint();
    if (game.mistakes.length > 0) {
      openHint({ kind: 'mistake', step: null, shownPieceId: null });
      return;
    }
    const step = nextHintStep(board, game.marks);
    if (step === null) {
      openHint({ kind: 'stuck', step: null, shownPieceId: null });
      return;
    }
    openHint({ kind: 'step', step, shownPieceId: null });
  }

  function revealMistake(): void {
    const [pieceId] = game.mistakes;
    if (pieceId === undefined) {
      return;
    }
    shownMistakes.value = [pieceId];
    openHint({ kind: 'mistake', step: null, shownPieceId: pieceId });
  }

  function applyHint(): void {
    const step = hint.value?.step ?? null;
    if (step === null) {
      return;
    }
    game.applyDecisions(step.decisions);
    const summary = `Applied: ${decisionSummary(step.decisions, strings.value)}.`;
    announce(game.locked ? `${summary} Solved!` : summary);
  }

  watch(() => game.marks, clearAll);
  watch(() => game.puzzleKey, clearAll);
  onScopeDispose(clearNotice);

  return {
    hint,
    highlight,
    shownMistakes,
    notice,
    canAssist,
    check,
    requestHint,
    revealMistake,
    applyHint,
    closeHint,
  };
}
