<script setup lang="ts">
import ContinueCard from '../components/newPuzzle/ContinueCard.vue';
import ImportCodeField from '../components/newPuzzle/ImportCodeField.vue';
import NewPuzzlePanel from '../components/newPuzzle/NewPuzzlePanel.vue';
import { findContinueGame } from '../newPuzzle/continueGame';

// Read once when the screen opens: a game can only change while the play screen is showing.
const continueGame = findContinueGame();
</script>

<template>
  <section class="new-puzzle-view">
    <h1>New puzzle</h1>
    <ContinueCard
      v-if="continueGame !== null"
      :game="continueGame"
    />
    <NewPuzzlePanel />
    <ImportCodeField />
  </section>
</template>

<style scoped>
.new-puzzle-view {
  display: grid;
  /* minmax(0, …) lets a wide child shrink instead of widening the page (WCAG 1.4.10 reflow). */
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem;
}

h1 {
  margin: 0;
  font-size: var(--text-page-title);
  line-height: 1.1;
  letter-spacing: -0.03em;
}

@media (min-width: 48rem) {
  .new-puzzle-view {
    max-width: 32rem;
  }
}
</style>
