<script setup lang="ts">
import ContinueCard from '../components/home/ContinueCard.vue';
import DailyCard from '../components/home/DailyCard.vue';
import ImportCodeField from '../components/home/ImportCodeField.vue';
import NewPuzzlePanel from '../components/home/NewPuzzlePanel.vue';
import { findContinueGame } from '../newPuzzle/continueGame';

// Read once when the screen opens: a game can only change while the play screen is showing.
const continueGame = findContinueGame();
</script>

<template>
  <section class="home-view">
    <h1>Home</h1>
    <DailyCard />
    <ContinueCard
      v-if="continueGame !== null"
      :game="continueGame"
    />
    <NewPuzzlePanel />
    <ImportCodeField />
  </section>
</template>

<style scoped>
.home-view {
  display: grid;
  gap: 1.5rem;
}

h1 {
  margin: 0;
}
</style>
