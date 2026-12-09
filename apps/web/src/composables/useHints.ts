import { computed, onScopeDispose, ref, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';

import { Mark } from '@game/engine';
import type { Step } from '@game/engine';

import { pieceLabel } from '../components/board/boardLabels';
import { explain } from '../hints/explain';
import { nextHintStep } from '../hints/nextHint';
import { decisionSummary } from '../hints/phrases';
import { useGameStore } from '../stores/gameStore';
import { useAnnouncer } from './useAnnouncer';
import { useTheme } from './useTheme';

/** How long the "No mistakes so far" toast stays. */
export const NOTICE_MS = 4000;

const MISTAKE_HINT_TEXT = "There's a mistake on the board.";
const STUCK_HINT_TEXT = 'No simple step found. Try Check.';

/** What the hint banner shows. */
export interface HintView {
  /** `mistake`: a wrong mark blocks the hint; `step`: a logical step; `stuck`: no step found. */
  kind: 'mistake' | 'step' | 'stuck';
  text: string;
  /** Set for `step`: Apply decides these pieces. */
  step: Step | null;
  /** True for a `mistake` that "Show me" has not flagged yet. */
  canReveal: boolean;
}

/** What `useHints()` returns. */
export interface UseHints {
  /** The open hint, or `null`. */
  hint: Readonly<Ref<HintView | null>>;
  /** Line ids and piece ids the open hint is about (and a mistake that was revealed). */
  highlight: ComputedRef<{ lines: number[]; pieces: number[] }>;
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

/** "1 mistake" or "2 mistakes". */
function mistakesOf(count: number): string {
  return `${count} ${count === 1 ? 'mistake' : 'mistakes'}`;
}

/**
 * The Check and Hint features (PLAN §3.9): the state behind the hint banner, the mistake
 * flags and the toast, plus the actions that count `checksUsed` / `hintsUsed`. Everything is
 * cleared when the marks change ("until the next move"). Call once from the play view's setup.
 */
export function useHints(): UseHints {
  const game = useGameStore();
  const { strings } = useTheme();
  const { announce } = useAnnouncer();

  const hint = ref<HintView | null>(null);
  const shownMistakes = ref<number[]>([]);
  const revealedMistake = ref<number | null>(null);
  const notice = ref<string | null>(null);
  let noticeTimer: ReturnType<typeof setTimeout> | null = null;

  const canAssist = computed(() => game.solution !== null && !game.locked);
  const highlight = computed(() => {
    const step = hint.value?.step ?? null;
    const revealed = revealedMistake.value === null ? [] : [revealedMistake.value];
    return {
      lines: step === null ? [] : step.lines,
      pieces: step === null ? revealed : step.decisions.map(({ piece }) => piece),
    };
  });

  function clearNotice(): void {
    if (noticeTimer !== null) {
      clearTimeout(noticeTimer);
      noticeTimer = null;
    }
    notice.value = null;
  }

  function showNotice(text: string, isAutoDismissed: boolean): void {
    clearNotice();
    notice.value = text;
    if (isAutoDismissed) {
      noticeTimer = setTimeout(clearNotice, NOTICE_MS);
    }
  }

  function closeHint(): void {
    hint.value = null;
    revealedMistake.value = null;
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
    const found = [...game.mistakes];
    shownMistakes.value = found;
    if (found.length === 0) {
      showNotice('No mistakes so far', true);
      announce('No mistakes so far.');
      return;
    }
    showNotice(`${mistakesOf(found.length)} found`, false);
    announce(`${mistakesOf(found.length)} found.`);
  }

  function openHint(view: HintView): void {
    hint.value = view;
    announce(view.text);
  }

  function requestHint(): void {
    const { board } = game;
    if (!canAssist.value || board === null) {
      return;
    }
    if (hint.value !== null) {
      // The same hint is still open: say it again without counting another request.
      announce(hint.value.text);
      return;
    }
    game.recordHint();
    if (game.mistakes.length > 0) {
      openHint({ kind: 'mistake', text: MISTAKE_HINT_TEXT, step: null, canReveal: true });
      return;
    }
    const step = nextHintStep(board, game.marks);
    if (step === null) {
      openHint({ kind: 'stuck', text: STUCK_HINT_TEXT, step: null, canReveal: false });
      return;
    }
    openHint({
      kind: 'step',
      text: explain(step, board, strings.value),
      step,
      canReveal: false,
    });
  }

  function revealMistake(): void {
    const { board } = game;
    const [pieceId] = game.mistakes;
    const piece =
      pieceId === undefined || board === null ? undefined : board.puzzle.pieces[pieceId];
    if (pieceId === undefined || piece === undefined) {
      return;
    }
    revealedMistake.value = pieceId;
    shownMistakes.value = [pieceId];
    const state = game.marks[pieceId] ?? Mark.UNKNOWN;
    const text = `This ${strings.value.piece} is marked wrongly.`;
    hint.value = { kind: 'mistake', text, step: null, canReveal: false };
    announce(`${text} ${pieceLabel(piece, state, strings.value)}`);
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
