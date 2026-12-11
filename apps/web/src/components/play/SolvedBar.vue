<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';

import { useSolvedSummary } from '../../composables/useSolvedSummary';
import UiButton from '../ui/UiButton.vue';
import UiCard from '../ui/UiCard.vue';

const emit = defineEmits<{
  shareResult: [];
  sharePuzzle: [];
}>();

const router = useRouter();
const { dailyDate, timeText, streakText } = useSolvedSummary();

const summary = computed(() =>
  streakText.value === null
    ? `Solved in ${timeText.value}`
    : `Solved in ${timeText.value} · ${streakText.value}`,
);

function handleShare(): void {
  if (dailyDate.value === null) {
    emit('sharePuzzle');
  } else {
    emit('shareResult');
  }
}

// The generator lives at #/new, which starts the next game.
function handleNewPuzzle(): void {
  void router.push('/new');
}
</script>

<template>
  <UiCard
    class="solved-bar"
    as="div"
  >
    <p class="solved-bar__summary">{{ summary }}</p>
    <div class="solved-bar__actions">
      <UiButton
        variant="primary"
        @click="handleShare"
      >
        {{ dailyDate === null ? 'Share puzzle' : 'Share result' }}
      </UiButton>
      <UiButton @click="handleNewPuzzle">New puzzle</UiButton>
    </div>
  </UiCard>
</template>

<style scoped>
.solved-bar.ui-card {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.875rem;
}

.solved-bar__summary {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 700;
}

.solved-bar__actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;
}
</style>
