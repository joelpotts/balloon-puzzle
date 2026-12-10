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
  gap: 1.5rem;
}

h1 {
  margin: 0;
}
</style>
