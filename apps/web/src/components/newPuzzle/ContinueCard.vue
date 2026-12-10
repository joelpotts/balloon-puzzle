<script setup lang="ts">
import { formatElapsed } from '../../newPuzzle/continueGame';
import type { ContinueGame } from '../../newPuzzle/continueGame';

interface Props {
  game: ContinueGame;
}

const { game } = defineProps<Props>();
</script>

<template>
  <section
    class="continue-card"
    aria-labelledby="continue-title"
  >
    <h2 id="continue-title">Continue</h2>
    <p>{{ game.size }}×{{ game.size }} puzzle, {{ formatElapsed(game.elapsedMs) }} played</p>
    <RouterLink
      class="continue-link"
      :to="`/p/${game.code}`"
    >
      Continue
    </RouterLink>
  </section>
</template>

<style scoped>
h2 {
  margin-top: 0;
}

.continue-link {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  padding: 0 1rem;
  border: 2px solid var(--page-fg);
  border-radius: 0.5rem;
}
</style>
