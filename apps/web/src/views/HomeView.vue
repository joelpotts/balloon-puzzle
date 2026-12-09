<script setup lang="ts">
import { ref } from 'vue';

import ContinueCard from '../components/home/ContinueCard.vue';
import DailyCard from '../components/home/DailyCard.vue';
import FirstRunCard from '../components/home/FirstRunCard.vue';
import ImportCodeField from '../components/home/ImportCodeField.vue';
import NewPuzzlePanel from '../components/home/NewPuzzlePanel.vue';
import { findContinueGame } from '../newPuzzle/continueGame';
import { INTRO_DISMISSED_KEY, hasAppData, save } from '../persistence/storage';

// Read once when the screen opens: a game can only change while the play screen is showing.
const continueGame = findContinueGame();
/** The "New here?" card shows until the player uses the app or dismisses it (BP-34). */
const isFirstRun = ref(!hasAppData());

function handleDismissIntro(): void {
  isFirstRun.value = false;
  save(INTRO_DISMISSED_KEY, true);
}
</script>

<template>
  <section class="home-view">
    <h1>Home</h1>
    <FirstRunCard
      v-if="isFirstRun"
      @dismiss="handleDismissIntro"
    />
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
