<script setup lang="ts">
import { formatElapsed } from '../../newPuzzle/continueGame';
import type { ContinueGame } from '../../newPuzzle/continueGame';
import PlayIcon from '../play/PlayIcon.vue';
import UiCard from '../ui/UiCard.vue';

interface Props {
  game: ContinueGame;
}

const { game } = defineProps<Props>();
</script>

<template>
  <UiCard
    class="continue-card"
    labelledBy="continue-title"
  >
    <div class="continue-text">
      <p
        id="continue-title"
        class="continue-label"
      >
        Unfinished
      </p>
      <p class="continue-detail">
        {{ game.size }}×{{ game.size }} · {{ formatElapsed(game.elapsedMs) }} played
      </p>
    </div>
    <RouterLink
      class="continue-link"
      :to="`/p/${game.code}`"
    >
      Continue
      <PlayIcon
        name="arrow"
        :size="18"
      />
    </RouterLink>
  </UiCard>
</template>

<style scoped>
.continue-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.75rem 0.75rem 0.75rem 1rem;
}

.continue-label {
  margin: 0;
  font-size: var(--text-label);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.continue-detail {
  margin: 0.125rem 0 0;
  font-size: 1.125rem;
  font-weight: 700;
}

/* The link looks like a primary button; the UI button set has no link variant yet. */
.continue-link {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 0.375rem;
  min-height: 3rem;
  padding: 0 1rem;
  border: var(--border);
  border-radius: var(--radius-control);
  background: var(--color-accent);
  box-shadow: var(--shadow-control);
  color: var(--color-ink);
  font-weight: 700;
  text-decoration: none;
}
</style>
