<script setup lang="ts">
import { computed } from 'vue';

import { useStartPuzzle } from '../../composables/useStartPuzzle';
import { useTheme } from '../../composables/useTheme';
import { DONE_TEXT, useTutorial } from '../../help/useTutorial';
import { useSettingsStore } from '../../stores/settingsStore';
import BoardView from '../board/BoardView.vue';
import GeneratingOverlay from '../GeneratingOverlay.vue';
import UiButton from '../ui/UiButton.vue';
import UiCard from '../ui/UiCard.vue';

/** The size and difficulty of the puzzle the final button starts. */
const FIRST_PUZZLE_SIZE = 6;

type SegmentState = 'done' | 'current' | 'todo';

const { settings } = useSettingsStore();
const tutorial = useTutorial();
const { game, explanation, instruction, progress, highlight, touchTool, mistakes, feedback } =
  tutorial;
const { strings } = useTheme();
const { isOverlayVisible, failureMessage, start, cancel } = useStartPuzzle();

/** One bar segment per step: finished steps are ink, the open step is accent, the rest paper. */
const segments = computed<SegmentState[]>(() =>
  Array.from({ length: progress.value.count }, (_, index) => {
    if (index < progress.value.done) {
      return 'done';
    }
    return index === progress.value.done && !game.solved ? 'current' : 'todo';
  }),
);
const stepText = computed(() =>
  game.solved ? 'All done' : `Step ${progress.value.number} of ${progress.value.count}`,
);
const inputs = computed(() => [
  { name: 'Touch', text: instruction.value?.touch ?? '' },
  { name: 'Mouse', text: instruction.value?.mouse ?? '' },
  { name: 'Keyboard', text: instruction.value?.keyboard ?? '' },
]);
/** A step that keeps pieces teaches "keep", every other step teaches the remove action. */
const howToLabel = computed(() => {
  const action = touchTool.value === 'secondary' ? strings.value.keep : strings.value.remove;
  return `How to ${action} it`;
});

function handleStartPuzzle(): void {
  void start(FIRST_PUZZLE_SIZE, 'easy');
}
</script>

<template>
  <UiCard
    id="tutorial"
    class="tutorial"
    labelledBy="tutorial-title"
  >
    <div class="tutorial-head">
      <h2
        id="tutorial-title"
        tabindex="-1"
      >
        Tutorial
      </h2>
      <p
        class="tutorial-count"
        aria-live="polite"
      >
        {{ stepText }}
      </p>
    </div>
    <template v-if="game.board !== null && game.evaluation !== null">
      <div
        class="tutorial-bar"
        aria-hidden="true"
        :style="{ '--steps': progress.count }"
      >
        <span
          v-for="(state, index) in segments"
          :key="index"
          :class="['tutorial-segment', `tutorial-segment--${state}`]"
        ></span>
      </div>
      <div class="tutorial-board">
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
      </div>
      <div
        class="tutorial-step"
        role="group"
        aria-label="Current step"
      >
        <template v-if="game.solved">
          <p class="tutorial-done">{{ DONE_TEXT }}</p>
          <p>You know enough to start a real puzzle.</p>
          <div class="tutorial-actions">
            <UiButton
              variant="primary"
              @click="handleStartPuzzle"
            >
              Start a 6×6 easy puzzle
            </UiButton>
            <UiButton @click="tutorial.restart">Play the tutorial again</UiButton>
          </div>
        </template>
        <template v-else>
          <p class="tutorial-prompt">
            {{ explanation }}
            <strong>{{ instruction?.summary }}</strong>
          </p>
          <ul
            class="tutorial-inputs"
            :aria-label="howToLabel"
          >
            <li
              v-for="input in inputs"
              :key="input.name"
            >
              <span class="tutorial-input-name">{{ input.name }}</span>
              {{ input.text }}
            </li>
          </ul>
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
      <div
        v-if="!game.solved"
        class="tutorial-actions"
      >
        <UiButton
          :size="44"
          @click="tutorial.restart"
        >
          Start over
        </UiButton>
      </div>
    </template>
    <GeneratingOverlay
      v-if="isOverlayVisible"
      @cancel="cancel"
    />
  </UiCard>
</template>

<style scoped>
.tutorial {
  --cell-max: 60px;

  display: flex;
  flex-direction: column;
  gap: 0.875rem;
  scroll-margin-top: 1rem;
}

.tutorial-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
}

h2 {
  margin: 0;
  font-size: var(--text-section);
}

.tutorial-count {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 700;
}

.tutorial-bar {
  display: grid;
  grid-template-columns: repeat(var(--steps), minmax(0, 1fr));
  gap: 0.375rem;
}

.tutorial-segment {
  height: 0.625rem;
  box-sizing: border-box;
  border: var(--border);
  border-radius: 999px;
  background: var(--color-paper);
}

.tutorial-segment--done {
  background: var(--color-ink);
}

.tutorial-segment--current {
  background: var(--color-accent);
}

.tutorial-board {
  /* Page margin, the tutorial card's padding and border, and this block's padding: the board sits
     inside the card, so the default (page width) would be too wide and push the page sideways. */
  --board-avail-w: calc(100vw - 2rem - 3.5rem);

  display: flex;
  justify-content: center;
  padding: 0.25rem 0.25rem 0.5rem;
}

.tutorial-step {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}

.tutorial-step p {
  margin: 0;
}

.tutorial-prompt {
  font-size: var(--text-body);
  line-height: 1.45;
}

.tutorial-inputs {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.9375rem;
}

.tutorial-inputs li {
  display: flex;
  align-items: baseline;
  gap: 0.625rem;
}

.tutorial-input-name {
  flex: none;
  width: 4.75rem;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

/* Reserves the line, so a wrong move does not push the board down. */
.tutorial-feedback {
  min-height: 1.5rem;
  font-weight: 700;
  visibility: hidden;
}

.tutorial-feedback--shown {
  visibility: visible;
}

.tutorial-done {
  font-size: var(--text-section);
  font-weight: 700;
}

.tutorial-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
</style>
