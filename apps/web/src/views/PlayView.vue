<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import { useRoute } from 'vue-router';

import { Mark, buildBoard, decodeCode } from '@game/engine';
import type { Board, Evaluation } from '@game/engine';

import { historyAnnouncement, moveAnnouncement } from '../a11y/announcements';
import type { AnnouncementContext, HistoryStep } from '../a11y/announcements';
import { isTextEntry, shortcutFor } from '../a11y/shortcuts';
import type { Shortcut } from '../a11y/shortcuts';
import BoardView from '../components/board/BoardView.vue';
import { pieceLabel } from '../components/board/boardLabels';
import type { PieceAction } from '../components/board/pieceAction';
import DailyCreating from '../components/daily/DailyCreating.vue';
import DailyFailed from '../components/daily/DailyFailed.vue';
import DailyHeading from '../components/daily/DailyHeading.vue';
import DailyNotStarted from '../components/daily/DailyNotStarted.vue';
import FirstRunCard from '../components/FirstRunCard.vue';
import InstallReminder from '../components/InstallReminder.vue';
import KeyboardHelp from '../components/KeyboardHelp.vue';
import AnalysisNote from '../components/play/AnalysisNote.vue';
import HintSheet from '../components/play/HintSheet.vue';
import PlayChips from '../components/play/PlayChips.vue';
import PlayControls from '../components/play/PlayControls.vue';
import PlayHeader from '../components/play/PlayHeader.vue';
import SolvedBar from '../components/play/SolvedBar.vue';
import StatusCard from '../components/play/StatusCard.vue';
import StatusLine from '../components/play/StatusLine.vue';
import WinSheet from '../components/play/WinSheet.vue';
import { playHeading, playMeta } from '../components/play/playHeading';
import { toolStatus } from '../components/play/toolStatus';
import ShareFallbackDialog from '../components/ShareFallbackDialog.vue';
import UiToast from '../components/ui/UiToast.vue';
import { useAnnouncer } from '../composables/useAnnouncer';
import { useFirstRun } from '../composables/useFirstRun';
import { useInstallReminder } from '../composables/useInstallReminder';
import { useFocusedPiece } from '../composables/useFocusedPiece';
import { useGameTimer } from '../composables/useGameTimer';
import { useHints } from '../composables/useHints';
import { useIsDesktop } from '../composables/useMediaQuery';
import { useRemainingHeight } from '../composables/useRemainingHeight';
import { useShare } from '../composables/useShare';
import { useTheme } from '../composables/useTheme';
import { useWinSheet } from '../composables/useWinSheet';
import { useDailyPuzzle } from '../daily/useDailyPuzzle';
import { useDailyStore } from '../stores/dailyStore';
import { useGameStore } from '../stores/gameStore';
import { useSettingsStore } from '../stores/settingsStore';

/** Space between the hint sheet and a toast above it. */
const TOAST_GAP_PX = 12;

const route = useRoute();
const game = useGameStore();
const { settings } = useSettingsStore();
const { strings } = useTheme();
const { announce, message } = useAnnouncer();
const daily = useDailyStore();
const controls = useTemplateRef<InstanceType<typeof PlayControls>>('controls');
const screen = useTemplateRef<HTMLElement>('screen');
const foldHeightPx = useRemainingHeight(screen);
const isDesktop = useIsDesktop();
const { focusedPieceId, handlePieceFocus, handleFocusOut } = useFocusedPiece();
const hints = useHints();
const { hint, highlight, shownMistakes, notice, canAssist } = hints;
const { manualText, notice: shareNotice, sharePuzzle, shareDailyResult, closeManual } = useShare();

useGameTimer();
const {
  status: dailyStatus,
  date: dailyDate,
  isToday: isDailyToday,
  failure: dailyFailure,
  isOverlayVisible: isGeneratingDaily,
  retry: retryDaily,
  cancel: cancelDaily,
} = useDailyPuzzle();
const { isFirstRun, dismiss: dismissFirstRun } = useFirstRun();

const code = computed(() => (typeof route.params.code === 'string' ? route.params.code : null));
const decoded = computed(() => (code.value === null ? null : decodeCode(code.value)));
const isCodeValid = computed(() => decoded.value?.ok === true);

/**
 * What a tap or a mouse click does (long-press and right-click do the other). Cycle mode has one
 * tap action, so the tool row's choice is ignored there.
 */
const tool = ref<PieceAction>('primary');
const touchTool = computed<PieceAction>(() =>
  settings.inputMode === 'cycle' ? 'primary' : tool.value,
);
const { isOpen: isWinSheetOpen, close: closeWinSheet } = useWinSheet();
const isHelpOpen = ref(false);

const isDailyRoute = computed(() => dailyStatus.value !== 'idle');
/** Whether the board for the current route is ready to show. */
const isBoardReady = computed(() =>
  isDailyRoute.value ? dailyStatus.value === 'ready' : isCodeValid.value,
);

/** Whether the puzzle for this route is loaded, so the board and controls are shown. */
const isPlayable = computed(
  () => isBoardReady.value && game.board !== null && game.evaluation !== null,
);
const { isShown: isInstallReminderShown, dismiss: dismissInstallReminder } = useInstallReminder(
  () => ({
    isHome: route.name === 'home',
    isPlayable: isPlayable.value,
    isFirstRun: isFirstRun.value,
  }),
);
const heading = computed(() =>
  playHeading(dailyDate.value, game.board?.puzzle.size ?? 0, game.analysis.grade?.tier ?? null),
);
/** Desktop: the meta line ("Daily #4 · 8×8 · Medium+ · 1-day streak") that replaces the label and chips. */
const meta = computed(() =>
  playMeta(heading.value, isDailyRoute.value ? daily.currentStreak : null),
);
const toastMessage = computed(() => notice.value ?? shareNotice.value);
/** The open hint sheet's height, so the toast sits above it. Desktop shows the hint as a card instead. */
const hintSheetHeightPx = ref(0);
const toastStyle = computed(() =>
  hint.value === null || isDesktop.value
    ? undefined
    : { '--toast-bottom': `${hintSheetHeightPx.value + TOAST_GAP_PX}px` },
);
/** The visible copy of the latest announcement, kept for the current puzzle only. */
const statusText = ref('');

/** The label of the piece the keyboard is on, as its button reads, for the desktop status card. */
const focusedLabel = computed<string | null>(() => {
  const id = focusedPieceId.value;
  const piece = id === null ? undefined : game.board?.puzzle.pieces[id];
  if (id === null || piece === undefined) {
    return null;
  }
  const { target, involved } = highlight.value.pieces;
  return pieceLabel(piece, game.marks[id] ?? Mark.UNKNOWN, strings.value, {
    mistake: shownMistakes.value.includes(id),
    highlighted: target.includes(id) || involved.includes(id),
  });
});
/** The status card says what the hint sheet card already says, so it stays quiet while one is open. */
const statusCardText = computed(() => (hint.value === null ? statusText.value : ''));

/** The play area is as tall as the screen below the top bar, so the controls end at the bottom. */
const foldStyle = computed(() =>
  foldHeightPx.value === null ? undefined : { '--play-fold-h': `${foldHeightPx.value}px` },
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

/** Line statuses are left out of announcements while clue progress is off. */
function announcementContext(board: Board, evaluation: Evaluation): AnnouncementContext {
  return {
    board,
    evaluation,
    strings: strings.value,
    showLineStatus: settings.clueProgress,
  };
}

/** Says what a move did, plus "Solved!" when it won the puzzle. */
function announceMove(pieceId: number): void {
  const { board, evaluation } = game;
  if (board === null || evaluation === null) {
    return;
  }
  const text = moveAnnouncement(announcementContext(board, evaluation), game.marks, pieceId);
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
    announcementContext(board, evaluation),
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
  announce('Board cleared. Undo brings your moves back.');
}

function runShortcut(shortcut: Shortcut): void {
  if (shortcut === 'undo') {
    handleUndo();
  } else if (shortcut === 'redo') {
    handleRedo();
  } else if (shortcut === 'reset') {
    controls.value?.askReset();
  } else if (shortcut === 'help') {
    isHelpOpen.value = true;
  } else if (shortcut === 'hint') {
    hints.requestHint();
  } else if (shortcut === 'check') {
    hints.check();
  }
}

/** Puts keyboard focus back on the board, so closing the hint sheet doesn't drop it on the page. */
async function restoreBoardFocus(): Promise<void> {
  const hadFocus = (document.activeElement?.closest('.hint-sheet') ?? null) !== null;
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

function handleCheckFromHint(): void {
  void restoreBoardFocus();
  hints.check();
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

watch(message, (text) => {
  if (text !== '') {
    statusText.value = text;
  }
});

watch(
  () => game.puzzleKey,
  () => {
    statusText.value = '';
  },
);

watch(tool, (next) => {
  announce(toolStatus(next, strings.value));
});
</script>

<template>
  <section
    ref="screen"
    :class="['play', { 'play--split': isDesktop && isPlayable }]"
    :data-analysis="game.analysis.status"
    @keydown="handleKeydown"
  >
    <h1
      v-if="!isPlayable && !isDailyRoute"
      class="play-title"
    >
      Play
    </h1>
    <DailyHeading
      v-if="!isPlayable && isDailyRoute && dailyStatus !== 'notStarted'"
      :date="dailyDate"
    />
    <template v-if="dailyStatus === 'loading'">
      <DailyCreating
        v-if="isGeneratingDaily"
        :isToday="isDailyToday"
        @cancel="cancelDaily"
      />
    </template>
    <DailyFailed
      v-else-if="dailyStatus === 'unavailable' && dailyFailure !== null"
      :reason="dailyFailure"
      :isToday="isDailyToday"
      @retry="retryDaily"
    />
    <DailyNotStarted v-else-if="dailyStatus === 'notStarted'" />
    <template v-else-if="isPlayable && game.board !== null && game.evaluation !== null">
      <div
        class="play-fold"
        :style="foldStyle"
      >
        <PlayHeader
          :label="isDesktop ? meta.text : heading.label"
          :spokenLabel="isDesktop ? meta.spoken : undefined"
          :title="isDesktop ? heading.desktopTitle : heading.title"
          :desktop="isDesktop"
          :elapsedMs="game.elapsedMs"
          :showTimer="settings.showTimer"
          @sharePuzzle="sharePuzzle"
        />
        <PlayChips
          v-if="!isDesktop"
          :info="heading.difficulty"
          :streak="isDailyRoute ? daily.currentStreak : null"
        />
        <FirstRunCard
          v-if="isDailyRoute && isFirstRun"
          @dismiss="dismissFirstRun"
        />
        <InstallReminder
          v-if="isInstallReminderShown"
          @dismiss="dismissInstallReminder"
        />
        <AnalysisNote
          v-if="analysisNotice !== null"
          :text="analysisNotice"
        />
        <div
          class="board-area"
          :style="{ '--n': game.board.puzzle.size }"
        >
          <BoardView
            :board="game.board"
            :marks="game.marks"
            :evaluation="game.evaluation"
            :locked="game.locked"
            :highlight="highlight"
            :mistakes="shownMistakes"
            :touchTool="touchTool"
            :clickTool="touchTool"
            dragPaint
            :showGrid="settings.showGrid"
            :outlined="settings.pieceOutlines"
            :showClueProgress="settings.clueProgress"
            :lineTicks="game.lineTicks"
            @lineTick="game.toggleLineTick"
            @pieceAction="handlePieceAction"
            @strokeStart="game.strokeBegin"
            @strokeOver="game.strokeOver"
            @strokeEnd="handleStrokeEnd"
            @pieceClear="handlePieceClear"
            @pieceFocus="handlePieceFocus"
            @focusout="handleFocusOut"
          />
          <StatusLine
            v-if="!isDesktop"
            :text="statusText"
          />
        </div>
        <StatusCard
          v-if="isDesktop"
          :focusedLabel="focusedLabel"
          :text="statusCardText"
        />
        <SolvedBar
          v-if="game.locked"
          class="fold-controls"
          @shareResult="shareDailyResult"
          @sharePuzzle="sharePuzzle"
        />
        <PlayControls
          v-else
          ref="controls"
          v-model:tool="tool"
          class="fold-controls"
          :canUndo="game.canUndo"
          :canRedo="game.canRedo"
          :canReset="game.canReset"
          :canAssist="canAssist"
          :showToolRow="settings.inputMode === 'tool'"
          :desktop="isDesktop"
          @undo="handleUndo"
          @redo="handleRedo"
          @reset="handleReset"
          @check="hints.check"
          @hint="hints.requestHint"
        />
        <!-- After the controls, so on desktop the card follows the action row in the tab order too. -->
        <HintSheet
          v-if="hint !== null"
          :hint="hint"
          :board="game.board"
          :card="isDesktop"
          @apply="handleApplyHint"
          @reveal="hints.revealMistake"
          @check="handleCheckFromHint"
          @close="handleCloseHint"
          @resize="hintSheetHeightPx = $event"
        />
      </div>
      <RouterLink
        v-if="isDesktop"
        class="keys-link"
        to="/help#keys"
      >
        Keyboard shortcuts
        <kbd>?</kbd>
      </RouterLink>
      <!-- The toast's text is announced already (LiveRegion), so this copy stays hidden from screen readers. -->
      <div
        v-if="toastMessage !== null"
        :class="[
          'toast-slot',
          {
            'toast-slot--cycle': settings.inputMode !== 'tool',
            'toast-slot--desktop': isDesktop,
          },
        ]"
        aria-hidden="true"
        :style="toastStyle"
      >
        <UiToast :message="toastMessage" />
      </div>
      <KeyboardHelp
        v-if="isHelpOpen"
        @close="isHelpOpen = false"
      />
      <WinSheet
        v-if="isWinSheetOpen"
        :shareNotice="shareNotice"
        @close="closeWinSheet"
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
.play {
  max-width: 34rem;
  margin: 0 auto;
}

.play-title {
  margin: 0 0 0.75rem;
  font-size: var(--text-page-title);
}

/*
 * The first screen of the play page: header, chips, board and controls fill the height below the
 * top bar (`--play-fold-h`, measured by useRemainingHeight) and the controls take the bottom. The
 * clue list sits below it, off screen until the player scrolls.
 */
.play-fold {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  min-height: var(--play-fold-h, calc(100dvh - var(--chrome-h)));
}

/* The toast rests above the controls: the tool row is taller than the cycle-mode controls. */
.toast-slot {
  --toast-bottom: 11rem;
}

.toast-slot--cycle {
  --toast-bottom: 7.5rem;
}

/*
 * What is left for the board and its status line. It is a size container, so its height does not
 * depend on its content and `100cqh` is the real remaining height. BoardView reads
 * `--board-avail-h`, which leaves room for the status line under the board.
 */
.board-area {
  --board-avail-h: calc(100cqh - 3.125rem);

  /* Cells are never under 24 px (1.5rem): a taller board makes the page scroll instead. */
  --board-min-h: calc((var(--n) + 0.9) * 1.5rem + 1.5rem + 3.125rem + 4px);

  flex: 1 1 0;
  min-height: max(15rem, var(--board-min-h));
  container-type: size;
}

.fold-controls {
  margin-top: auto;
}

/*
 * Desktop (1024 px up, BP-50): two columns. The board card is on the left and the rest of the
 * screen is stacked on the right, so `.play-fold` stops being a box and its children join the grid.
 * The board spans every row; the last row takes its spare height, so the right column keeps its
 * spacing whichever is taller.
 */
.play--split {
  display: grid;
  grid-template-columns: auto minmax(22.5rem, 1fr);
  grid-template-rows: repeat(9, auto) minmax(0, 1fr);
  column-gap: 2rem;
  align-items: start;
  max-width: none;
}

.play--split .play-fold {
  display: contents;
}

.play--split .play-fold > *,
.play--split > .keys-link {
  grid-column: 2;
  margin: 0 0 1.125rem;
}

.play--split .play-fold > .board-area {
  /* Cells fit the height under the top bar and the width left of the right column. */
  --board-avail-h: calc(100dvh - var(--chrome-h));
  --board-avail-w: calc(100vw - 4rem - 22.5rem - 2rem);

  grid-column: 1;
  grid-row: 1 / -1;
  min-height: 0;
  margin: 0;
  container-type: normal;
}

.keys-link {
  justify-self: start;
  color: var(--color-ink);
  font-weight: 700;
  text-decoration-thickness: 2px;
  text-underline-offset: 3px;
}

.keys-link kbd {
  font-family: inherit;
}

.toast-slot--desktop {
  --toast-bottom: 1.5rem;
}
</style>
