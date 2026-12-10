<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import { useRoute } from 'vue-router';

import { buildBoard, decodeCode } from '@game/engine';

import { historyAnnouncement, moveAnnouncement } from '../a11y/announcements';
import type { HistoryStep } from '../a11y/announcements';
import { isTextEntry, shortcutFor } from '../a11y/shortcuts';
import type { Shortcut } from '../a11y/shortcuts';
import BoardView from '../components/board/BoardView.vue';
import ClueList from '../components/board/ClueList.vue';
import type { PieceAction } from '../components/board/pieceAction';
import DailyHeader from '../components/daily/DailyHeader.vue';
import DailyUnavailable from '../components/DailyUnavailable.vue';
import FirstRunCard from '../components/FirstRunCard.vue';
import GameHeader from '../components/GameHeader.vue';
import GeneratingOverlay from '../components/GeneratingOverlay.vue';
import HintBanner from '../components/HintBanner.vue';
import KeyboardHelp from '../components/KeyboardHelp.vue';
import ShareFallbackDialog from '../components/ShareFallbackDialog.vue';
import Toolbar from '../components/Toolbar.vue';
import WinDialog from '../components/WinDialog.vue';
import { useAnnouncer } from '../composables/useAnnouncer';
import { useFirstRun } from '../composables/useFirstRun';
import { useGameTimer } from '../composables/useGameTimer';
import { useHints } from '../composables/useHints';
import { useShare } from '../composables/useShare';
import { useTheme } from '../composables/useTheme';
import { useDailyPuzzle } from '../daily/useDailyPuzzle';
import { useGameStore } from '../stores/gameStore';
import { useSettingsStore } from '../stores/settingsStore';

const route = useRoute();
const game = useGameStore();
const { settings } = useSettingsStore();
const { strings } = useTheme();
const { announce } = useAnnouncer();
const toolbar = useTemplateRef<InstanceType<typeof Toolbar>>('toolbar');
const hints = useHints();
const { hint, highlight, shownMistakes, notice, canAssist } = hints;
const { manualText, notice: shareNotice, sharePuzzle, shareDailyResult, closeManual } = useShare();

useGameTimer();
const {
  status: dailyStatus,
  date: dailyDate,
  isToday: isDailyToday,
  isOverlayVisible: isGeneratingDaily,
  retry: retryDaily,
  cancel: cancelDaily,
} = useDailyPuzzle();
const { isFirstRun, dismiss: dismissFirstRun } = useFirstRun();

const code = computed(() => (typeof route.params.code === 'string' ? route.params.code : null));
const decoded = computed(() => (code.value === null ? null : decodeCode(code.value)));
const isCodeValid = computed(() => decoded.value?.ok === true);

/** What a touch tap does. Cycle mode has one tap action, so the toolbar tool is ignored there. */
const tool = ref<PieceAction>('primary');
const touchTool = computed<PieceAction>(() =>
  settings.inputMode === 'cycle' ? 'primary' : tool.value,
);
const isWinDialogOpen = ref(false);
const isHelpOpen = ref(false);

const isDailyRoute = computed(() => dailyStatus.value !== 'idle');
/** Whether the board for the current route is ready to show. */
const isBoardReady = computed(() =>
  isDailyRoute.value ? dailyStatus.value === 'ready' : isCodeValid.value,
);

/** A non-blocking note about a puzzle the worker could not prove unique; play continues. */
const analysisNotice = computed<string | null>(() => {
  if (!isBoardReady.value) {
    return null;
  }
  switch (game.analysis.status) {
    case 'multiple':
      return 'This puzzle has more than one solution; any valid answer counts.';
    case 'none':
      return 'This puzzle has no valid solution.';
    case 'unverified':
      return "Couldn't verify this puzzle.";
    case 'idle':
    case 'pending':
    case 'unique':
      return null;
  }
});

/** Says what a move did, plus "Solved!" when it won the puzzle. */
function announceMove(pieceId: number): void {
  const { board, evaluation } = game;
  if (board === null || evaluation === null) {
    return;
  }
  const text = moveAnnouncement({ board, evaluation, strings: strings.value }, game.marks, pieceId);
  announce(game.locked ? `${text} Solved!` : text);
}

function handlePieceAction(pieceId: number, action: PieceAction): void {
  const before = game.marks[pieceId];
  game.act(pieceId, action);
  if (game.marks[pieceId] !== before) {
    announceMove(pieceId);
  }
}

/** Ends a stroke and says what it did: like a single move for one piece, a count for more. */
function handleStrokeEnd(): void {
  const moves = game.strokeEnd();
  const [first] = moves;
  if (first === undefined) {
    return;
  }
  if (moves.length === 1) {
    announceMove(first.piece);
    return;
  }
  const text = `${moves.length} ${strings.value.pieces} changed.`;
  announce(game.locked ? `${text} Solved!` : text);
}

function handlePieceClear(pieceId: number): void {
  const before = game.marks[pieceId];
  game.clear(pieceId);
  if (game.marks[pieceId] !== before) {
    announceMove(pieceId);
  }
}

/** Runs an undo or redo and says which piece changed. */
function stepHistory(step: HistoryStep, run: () => void): void {
  const before = [...game.marks];
  run();
  const { board, evaluation } = game;
  if (board === null || evaluation === null) {
    return;
  }
  const text = historyAnnouncement(
    step,
    { board, evaluation, strings: strings.value },
    before,
    game.marks,
  );
  if (text !== null) {
    announce(text);
  }
}

function handleUndo(): void {
  stepHistory('Undone', game.undo);
}

function handleRedo(): void {
  stepHistory('Redone', game.redo);
}

function handleReset(): void {
  game.reset();
  announce('Cleared all moves.');
}

function runShortcut(shortcut: Shortcut): void {
  if (shortcut === 'undo') {
    handleUndo();
  } else if (shortcut === 'redo') {
    handleRedo();
  } else if (shortcut === 'reset') {
    toolbar.value?.askReset();
  } else if (shortcut === 'help') {
    isHelpOpen.value = true;
  } else if (shortcut === 'hint') {
    hints.requestHint();
  } else if (shortcut === 'check') {
    hints.check();
  }
}

/** Puts keyboard focus back on the board, so closing the hint banner doesn't drop it on the page. */
async function restoreBoardFocus(): Promise<void> {
  const hadFocus = (document.activeElement?.closest('.hint-banner') ?? null) !== null;
  await nextTick();
  if (hadFocus) {
    document.querySelector<HTMLElement>('.board-view [data-piece-id][tabindex="0"]')?.focus();
  }
}

function handleCloseHint(): void {
  void restoreBoardFocus();
  hints.closeHint();
}

function handleApplyHint(): void {
  void restoreBoardFocus();
  hints.applyHint();
}

/** Global shortcuts: only for key presses inside this view, never in a text field or a dialog. */
function handleKeydown(event: KeyboardEvent): void {
  const isInDialog = event.target instanceof Element && event.target.closest('dialog') !== null;
  if (event.defaultPrevented || isInDialog || isTextEntry(event.target)) {
    return;
  }
  const shortcut = shortcutFor(event);
  if (shortcut !== null) {
    event.preventDefault();
    runShortcut(shortcut);
  }
}

watch(
  decoded,
  (result) => {
    if (code.value !== null && result?.ok) {
      game.load({ kind: 'code', code: code.value }, buildBoard(result.value));
    }
  },
  { immediate: true },
);

watch(
  () => game.locked,
  (isLocked, wasLocked) => {
    isWinDialogOpen.value = isLocked && !wasLocked;
  },
);
</script>

<template>
  <section
    :data-analysis="game.analysis.status"
    @keydown="handleKeydown"
  >
    <h1>{{ isDailyRoute ? 'Daily puzzle' : 'Play' }}</h1>
    <FirstRunCard
      v-if="isDailyRoute && isFirstRun"
      @dismiss="dismissFirstRun"
    />
    <p
      v-if="analysisNotice !== null"
      class="analysis-notice"
      role="status"
    >
      {{ analysisNotice }}
    </p>
    <template v-if="dailyStatus === 'loading'">
      <p role="status">Loading the puzzle…</p>
      <GeneratingOverlay
        v-if="isGeneratingDaily"
        @cancel="cancelDaily"
      />
    </template>
    <DailyUnavailable
      v-else-if="dailyStatus === 'unavailable' || dailyStatus === 'notStarted'"
      :reason="dailyStatus === 'notStarted' ? 'notStarted' : 'failed'"
      :isToday="isDailyToday"
      @retry="retryDaily"
    />
    <template v-else-if="isBoardReady && game.board !== null && game.evaluation !== null">
      <DailyHeader
        v-if="dailyDate !== null"
        :date="dailyDate"
      />
      <GameHeader
        :elapsedMs="game.elapsedMs"
        :showTimer="settings.showTimer"
      />
      <BoardView
        :board="game.board"
        :marks="game.marks"
        :evaluation="game.evaluation"
        :locked="game.locked"
        :highlight="highlight"
        :mistakes="shownMistakes"
        :touchTool="touchTool"
        dragPaint
        @pieceAction="handlePieceAction"
        @strokeStart="game.strokeBegin"
        @strokeOver="game.strokeOver"
        @strokeEnd="handleStrokeEnd"
        @pieceClear="handlePieceClear"
      />
      <HintBanner
        v-if="hint !== null"
        :text="hint.text"
        :canApply="hint.step !== null"
        :canReveal="hint.canReveal"
        @apply="handleApplyHint"
        @reveal="hints.revealMistake"
        @close="handleCloseHint"
      />
      <ClueList :evaluation="game.evaluation" />
      <Toolbar
        ref="toolbar"
        v-model:tool="tool"
        :canUndo="game.canUndo"
        :canRedo="game.canRedo"
        :canReset="game.canReset"
        :canAssist="canAssist"
        :showToolToggle="settings.inputMode === 'tool'"
        @undo="handleUndo"
        @redo="handleRedo"
        @reset="handleReset"
        @check="hints.check"
        @hint="hints.requestHint"
        @sharePuzzle="sharePuzzle"
      />
      <p
        v-if="notice !== null"
        class="notice"
        aria-hidden="true"
      >
        {{ notice }}
      </p>
      <p
        v-if="shareNotice !== null"
        class="notice"
        aria-hidden="true"
      >
        {{ shareNotice }}
      </p>
      <p class="help-row">
        <button
          type="button"
          @click="isHelpOpen = true"
        >
          Keyboard shortcuts
        </button>
      </p>
      <KeyboardHelp
        v-if="isHelpOpen"
        @close="isHelpOpen = false"
      />
      <WinDialog
        v-if="isWinDialogOpen"
        :shareNotice="shareNotice"
        @close="isWinDialogOpen = false"
        @shareResult="shareDailyResult"
        @sharePuzzle="sharePuzzle"
      />
      <ShareFallbackDialog
        v-if="manualText !== null"
        :text="manualText"
        @close="closeManual"
      />
    </template>
    <template v-else>
      <p role="alert">This puzzle code isn't valid.</p>
      <RouterLink to="/new">Make a new puzzle</RouterLink>
    </template>
  </section>
</template>

<style scoped>
.analysis-notice {
  padding: 0.5rem 0.75rem;
  border: 2px solid var(--page-fg);
  border-radius: 0.5rem;
}

.notice {
  max-width: 32rem;
  margin: 0.5rem auto;
  padding: 0.5rem 0.75rem;
  border: 2px solid var(--page-fg);
  border-radius: 0.5rem;
  text-align: center;
}

.help-row {
  text-align: center;
}

.help-row button {
  min-height: 2.75rem;
  padding: 0 1rem;
}
</style>
