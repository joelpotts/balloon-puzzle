<script setup lang="ts">
import { useStartPuzzle } from '../../composables/useStartPuzzle';
import { DONE_TEXT, useTutorial } from '../../help/useTutorial';
import { useSettingsStore } from '../../stores/settingsStore';
import BoardView from '../board/BoardView.vue';
import GeneratingOverlay from '../GeneratingOverlay.vue';

/** The size and difficulty of the puzzle the final button starts. */
const FIRST_PUZZLE_SIZE = 6;

const { settings } = useSettingsStore();
const tutorial = useTutorial();
const { game, prompt, progress, highlight, touchTool, mistakes, feedback } = tutorial;
const { isOverlayVisible, failureMessage, start, cancel } = useStartPuzzle();

function handleStartPuzzle(): void {
  void start(FIRST_PUZZLE_SIZE, 'easy');
}
</script>

<template>
  <section
    class="tutorial"
    aria-labelledby="tutorial-title"
  >
    <h2 id="tutorial-title">Try it</h2>
    <template v-if="game.board !== null && game.evaluation !== null">
      <div
        class="tutorial-step"
        role="group"
        aria-label="Current step"
      >
        <template v-if="game.solved">
          <p class="tutorial-done">{{ DONE_TEXT }}</p>
          <p>You know enough to start a real puzzle.</p>
          <p class="tutorial-actions">
            <button
              type="button"
              class="tutorial-button tutorial-button--primary"
              @click="handleStartPuzzle"
            >
              Start a 6×6 easy puzzle
            </button>
            <button
              type="button"
              class="tutorial-button"
              @click="tutorial.restart"
            >
              Play the tutorial again
            </button>
          </p>
        </template>
        <template v-else>
          <p class="tutorial-progress">{{ progress }}</p>
          <p class="tutorial-prompt">{{ prompt }}</p>
          <p
            class="tutorial-feedback"
            :class="{ 'tutorial-feedback--shown': feedback !== null }"
          >
            {{ feedback }}
          </p>
        </template>
        <p
          v-if="failureMessage !== null"
          role="alert"
        >
          {{ failureMessage }}
        </p>
      </div>
      <BoardView
        :board="game.board"
        :marks="game.marks"
        :evaluation="game.evaluation"
        :locked="game.locked"
        :highlight="highlight"
        :mistakes="mistakes"
        :touchTool="touchTool"
        :showGrid="settings.showGrid"
        :outlined="settings.pieceOutlines"
        @pieceAction="tutorial.handlePieceAction"
        @pieceClear="tutorial.handlePieceClear"
      />
      <p
        v-if="!game.solved"
        class="tutorial-actions"
      >
        <button
          type="button"
          class="tutorial-button"
          @click="tutorial.restart"
        >
          Start over
        </button>
      </p>
    </template>
    <GeneratingOverlay
      v-if="isOverlayVisible"
      @cancel="cancel"
    />
  </section>
</template>

<style scoped>
h2 {
  margin-top: 0;
}

.tutorial-step {
  max-width: 32rem;
  margin: 0 auto 1rem;
}

.tutorial-progress {
  margin: 0 0 0.25rem;
  font-weight: 700;
}

.tutorial-prompt {
  margin: 0 0 0.5rem;
}

/* Reserves the line, so a wrong move does not push the board down. */
.tutorial-feedback {
  min-height: 1.5rem;
  margin: 0;
  font-weight: 700;
  visibility: hidden;
}

.tutorial-feedback--shown {
  visibility: visible;
}

.tutorial-done {
  margin: 0 0 0.5rem;
  font-size: 1.25rem;
  font-weight: 700;
}

.tutorial-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem;
}

.tutorial-button {
  min-height: 2.75rem;
  padding: 0 1rem;
  border: 2px solid var(--page-fg);
  border-radius: 0.5rem;
  background: var(--page-bg);
  color: var(--page-fg);
  font: inherit;
  cursor: pointer;
}

.tutorial-button--primary {
  border-color: var(--accent);
  background: var(--accent);
  color: var(--page-bg);
}
</style>
