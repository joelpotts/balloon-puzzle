<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue';
import { useRoute } from 'vue-router';

import { buildBoard, decodeCode } from '@game/engine';

import { historyAnnouncement, moveAnnouncement } from '../a11y/announcements';
import type { HistoryStep } from '../a11y/announcements';
import { isTextEntry, shortcutFor } from '../a11y/shortcuts';
import type { Shortcut } from '../a11y/shortcuts';
import BoardView from '../components/board/BoardView.vue';
import ClueList from '../components/board/ClueList.vue';
import type { PieceAction } from '../components/board/pieceAction';
import KeyboardHelp from '../components/KeyboardHelp.vue';
import Toolbar from '../components/Toolbar.vue';
import WinDialog from '../components/WinDialog.vue';
import { useAnnouncer } from '../composables/useAnnouncer';
import { useTheme } from '../composables/useTheme';
import { useGameStore } from '../stores/gameStore';
import { useSettingsStore } from '../stores/settingsStore';

const route = useRoute();
const game = useGameStore();
const { settings } = useSettingsStore();
const { strings } = useTheme();
const { announce } = useAnnouncer();
const toolbar = useTemplateRef<InstanceType<typeof Toolbar>>('toolbar');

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

const description = computed(() => {
  if (typeof route.params.date === 'string') {
    return `Daily puzzle for ${route.params.date}`;
  }
  return 'Daily puzzle for today';
});

/** A non-blocking note about a puzzle the worker could not prove unique; play continues. */
const analysisNotice = computed<string | null>(() => {
  if (!isCodeValid.value) {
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
  }
  // BP-29 adds 'hint' and 'check' here.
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
    <h1>Play</h1>
    <p
      v-if="analysisNotice !== null"
      class="analysis-notice"
      role="status"
    >
      {{ analysisNotice }}
    </p>
    <template v-if="code === null">
      <p>{{ description }}</p>
    </template>
    <template v-else-if="isCodeValid && game.board !== null && game.evaluation !== null">
      <BoardView
        :board="game.board"
        :marks="game.marks"
        :evaluation="game.evaluation"
        :locked="game.locked"
        :touchTool="touchTool"
        @pieceAction="handlePieceAction"
        @pieceClear="handlePieceClear"
      />
      <ClueList :evaluation="game.evaluation" />
      <Toolbar
        ref="toolbar"
        v-model:tool="tool"
        :canUndo="game.canUndo"
        :canRedo="game.canRedo"
        :canReset="game.canReset"
        :showToolToggle="settings.inputMode === 'tool'"
        @undo="handleUndo"
        @redo="handleRedo"
        @reset="handleReset"
      />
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
        @close="isWinDialogOpen = false"
      />
    </template>
    <template v-else>
      <p role="alert">This puzzle code isn't valid.</p>
      <RouterLink to="/">Back to home</RouterLink>
    </template>
  </section>
</template>

<style scoped>
.analysis-notice {
  padding: 0.5rem 0.75rem;
  border: 2px solid var(--page-fg);
  border-radius: 0.5rem;
}

.help-row {
  text-align: center;
}

.help-row button {
  min-height: 2.75rem;
  padding: 0 1rem;
}
</style>
