import { computed, onScopeDispose, ref, shallowRef } from 'vue';
import type { ComputedRef, Ref } from 'vue';

import type { Step } from '@game/engine';

import { moveAnnouncement } from '../a11y/announcements';
import { NO_HIGHLIGHT, highlightFromStep } from '../components/board/boardHighlight';
import type { BoardHighlight } from '../components/board/boardHighlight';
import type { PieceAction } from '../components/board/pieceAction';
import { useAnnouncer } from '../composables/useAnnouncer';
import { useTheme } from '../composables/useTheme';
import { explain } from '../hints/explain';
import { nextMark } from '../stores/markTransitions';
import { useTutorialGameStore } from '../stores/gameStore';
import {
  completedStepCount,
  isWrongMark,
  nextTutorialStep,
  remainingOfStep,
  stepInstruction,
  stepNeedsKeep,
  tutorialPlan,
} from './tutorialFlow';
import type { StepInstruction } from './tutorialFlow';
import { loadTutorialPuzzle } from './tutorialPuzzle';

/** How long a wrong move stays on the board before it is taken back. */
export const WRONG_MOVE_UNDO_MS = 900;

/** Shown (and announced) when a move is wrong. */
export const WRONG_MOVE_TEXT = 'Not quite, try again.';

/** Shown when the last step is done. */
export const DONE_TEXT = "You've got it!";

const TUTORIAL_SOURCE = { kind: 'code', code: 'tutorial' } as const;

/** Whether two steps are the same reasoning (technique and lines), whatever is left to decide. */
function isSameStep(a: Step | null, b: Step | null): boolean {
  return a?.technique === b?.technique && JSON.stringify(a?.lines) === JSON.stringify(b?.lines);
}

/** Where the player is in the plan. `number` stays at the last step once everything is done. */
export interface TutorialProgress {
  number: number;
  count: number;
  done: number;
}

/** What `useTutorial()` returns. */
export interface UseTutorial {
  game: ReturnType<typeof useTutorialGameStore>;
  /** Why the open step's moves are right, or `null` once solved. */
  explanation: ComputedRef<string | null>;
  /** How to make the open step's moves, per input, or `null` once solved. */
  instruction: ComputedRef<StepInstruction | null>;
  /** The explanation and the instruction's summary as one sentence run, for announcements. */
  prompt: ComputedRef<string | null>;
  /** Which step the player is on: `number` from 1, of `count`; `done` steps are finished. */
  progress: ComputedRef<TutorialProgress>;
  highlight: ComputedRef<BoardHighlight>;
  /** What a touch tap does for the open step. */
  touchTool: ComputedRef<PieceAction>;
  /** The piece a wrong move is on until it is taken back, as a list for `BoardView`. */
  mistakes: ComputedRef<number[]>;
  /** The wrong-move message while a wrong move is on the board. */
  feedback: Readonly<Ref<string | null>>;
  handlePieceAction: (pieceId: number, action: PieceAction) => void;
  handlePieceClear: (pieceId: number) => void;
  restart: () => void;
}

/**
 * The guided tutorial (PLAN §6.2): plays the original 4×4 puzzle in a memory-only game store,
 * explains the next T1/T2 step with the hint wording, and takes back moves that are wrong.
 * Call once from the tutorial component's setup.
 */
export function useTutorial(): UseTutorial {
  const { board, solution } = loadTutorialPuzzle();
  const plan = tutorialPlan(board);
  const game = useTutorialGameStore();
  const { strings } = useTheme();
  const { announce } = useAnnouncer();

  const wrongPiece = ref<number | null>(null);
  const feedback = ref<string | null>(null);
  const step = shallowRef<Step | null>(null);
  let undoTimer: ReturnType<typeof setTimeout> | null = null;

  const explanation = computed(() =>
    step.value === null ? null : explain(step.value, board, strings.value),
  );
  const instruction = computed(() =>
    step.value === null ? null : stepInstruction(step.value, strings.value),
  );
  const prompt = computed(() =>
    explanation.value === null || instruction.value === null
      ? null
      : `${explanation.value} ${instruction.value.summary}`,
  );
  const progress = computed<TutorialProgress>(() => {
    const done = completedStepCount(plan, game.marks);
    return { number: Math.min(done + 1, plan.length), count: plan.length, done };
  });
  const highlight = computed(() =>
    step.value === null ? NO_HIGHLIGHT : highlightFromStep(board, game.marks, step.value),
  );
  const touchTool = computed<PieceAction>(() =>
    stepNeedsKeep(step.value) ? 'secondary' : 'primary',
  );
  const mistakes = computed(() => (wrongPiece.value === null ? [] : [wrongPiece.value]));

  function stopUndoTimer(): void {
    if (undoTimer !== null) {
      clearTimeout(undoTimer);
      undoTimer = null;
    }
  }

  /** Finishes the open step first; only then asks the solver for the next one. */
  function chooseStep(): Step | null {
    if (game.solved) {
      return null;
    }
    const rest = step.value === null ? null : remainingOfStep(step.value, game.marks);
    return rest ?? nextTutorialStep(board, game.marks);
  }

  function takeBackWrongMove(): void {
    undoTimer = null;
    game.undo();
    wrongPiece.value = null;
    feedback.value = null;
  }

  function rejectMove(pieceId: number): void {
    wrongPiece.value = pieceId;
    feedback.value = WRONG_MOVE_TEXT;
    announce(WRONG_MOVE_TEXT);
    undoTimer = setTimeout(takeBackWrongMove, WRONG_MOVE_UNDO_MS);
  }

  function acceptMove(pieceId: number): void {
    const { evaluation } = game;
    const text =
      evaluation === null
        ? ''
        : moveAnnouncement({ board, evaluation, strings: strings.value }, game.marks, pieceId);
    const previous = step.value;
    step.value = chooseStep();
    if (step.value === null) {
      announce(`${text} ${DONE_TEXT}`);
    } else if (isSameStep(previous, step.value)) {
      announce(text);
    } else {
      announce(`${text} Next: ${prompt.value ?? ''}`);
    }
  }

  function handlePieceAction(pieceId: number, action: PieceAction): void {
    const from = game.marks[pieceId];
    if (wrongPiece.value !== null || game.locked || from === undefined) {
      return;
    }
    const to = nextMark(from, action, 'tool');
    game.act(pieceId, action);
    if (isWrongMark(solution, pieceId, to)) {
      rejectMove(pieceId);
    } else {
      acceptMove(pieceId);
    }
  }

  function handlePieceClear(pieceId: number): void {
    if (wrongPiece.value !== null || game.locked) {
      return;
    }
    game.clear(pieceId);
    acceptMove(pieceId);
  }

  function begin(): void {
    stopUndoTimer();
    wrongPiece.value = null;
    feedback.value = null;
    game.load(TUTORIAL_SOURCE, board);
    step.value = nextTutorialStep(board, game.marks);
  }

  function restart(): void {
    begin();
    announce(prompt.value ?? '');
  }

  begin();
  onScopeDispose(stopUndoTimer);

  return {
    game,
    explanation,
    instruction,
    prompt,
    progress,
    highlight,
    touchTool,
    mistakes,
    feedback,
    handlePieceAction,
    handlePieceClear,
    restart,
  };
}
