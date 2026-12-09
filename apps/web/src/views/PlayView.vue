<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import { buildBoard, decodeCode } from '@game/engine';

import BoardView from '../components/board/BoardView.vue';
import type { PieceAction } from '../components/board/pieceAction';
import Toolbar from '../components/Toolbar.vue';
import WinDialog from '../components/WinDialog.vue';
import { useGameStore } from '../stores/gameStore';
import { useSettingsStore } from '../stores/settingsStore';

const route = useRoute();
const game = useGameStore();
const { settings } = useSettingsStore();

const code = computed(() => (typeof route.params.code === 'string' ? route.params.code : null));
const decoded = computed(() => (code.value === null ? null : decodeCode(code.value)));
const isCodeValid = computed(() => decoded.value?.ok === true);

/** What a touch tap does. Cycle mode has one tap action, so the toolbar tool is ignored there. */
const tool = ref<PieceAction>('primary');
const touchTool = computed<PieceAction>(() =>
  settings.inputMode === 'cycle' ? 'primary' : tool.value,
);
const isWinDialogOpen = ref(false);

const description = computed(() => {
  if (typeof route.params.date === 'string') {
    return `Daily puzzle for ${route.params.date}`;
  }
  return 'Daily puzzle for today';
});

function handleUndo(): void {
  game.undo();
}

function handleRedo(): void {
  game.redo();
}

function handleReset(): void {
  game.reset();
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
  <section>
    <h1>Play</h1>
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
        @pieceAction="game.act"
      />
      <Toolbar
        v-model:tool="tool"
        :canUndo="game.canUndo"
        :canRedo="game.canRedo"
        :canReset="game.canReset"
        :showToolToggle="settings.inputMode === 'tool'"
        @undo="handleUndo"
        @redo="handleRedo"
        @reset="handleReset"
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
