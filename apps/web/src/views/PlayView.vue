<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import { Mark, buildBoard, decodeCode, evaluate } from '@game/engine';

import BoardView from '../components/board/BoardView.vue';

const route = useRoute();

const code = computed(() => (typeof route.params.code === 'string' ? route.params.code : null));
const decoded = computed(() => (code.value === null ? null : decodeCode(code.value)));
const board = computed(() => (decoded.value?.ok ? buildBoard(decoded.value.value) : null));
// BP-25 replaces these dev-wiring marks with the game store.
const marks = computed(() => board.value?.puzzle.pieces.map(() => Mark.UNKNOWN) ?? []);
const evaluation = computed(() =>
  board.value === null ? null : evaluate(board.value, marks.value),
);

const description = computed(() => {
  if (typeof route.params.date === 'string') {
    return `Daily puzzle for ${route.params.date}`;
  }
  return 'Daily puzzle for today';
});
</script>

<template>
  <section>
    <h1>Play</h1>
    <template v-if="code === null">
      <p>{{ description }}</p>
    </template>
    <template v-else-if="board !== null && evaluation !== null">
      <BoardView
        :board="board"
        :marks="marks"
        :evaluation="evaluation"
      />
    </template>
    <template v-else>
      <p role="alert">This puzzle code isn't valid.</p>
      <RouterLink to="/">Back to home</RouterLink>
    </template>
  </section>
</template>
