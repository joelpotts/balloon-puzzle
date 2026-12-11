<script setup lang="ts">
import { computed } from 'vue';

import { useTheme } from '../../composables/useTheme';
import GeneratingBar from '../GeneratingBar.vue';
import UiButton from '../ui/UiButton.vue';
import UiCard from '../ui/UiCard.vue';

interface Props {
  /** True for today's puzzle, false for an archive date. */
  isToday: boolean;
}

const { isToday } = defineProps<Props>();

const emit = defineEmits<{
  cancel: [];
}>();

const { theme } = useTheme();

const text = computed(() => (isToday ? 'Making today’s puzzle…' : 'Making this puzzle…'));
</script>

<template>
  <div class="daily-creating">
    <!-- A polite status: it is announced when it appears, without taking focus. -->
    <UiCard
      class="daily-creating__card"
      as="div"
      role="status"
    >
      <component
        :is="theme.CreatingIllustration"
        v-if="theme.CreatingIllustration"
      />
      <p class="daily-creating__text">{{ text }}</p>
      <GeneratingBar class="daily-creating__bar" />
      <UiButton
        :size="44"
        @click="emit('cancel')"
      >
        Cancel
      </UiButton>
    </UiCard>
    <p class="daily-creating__note">Big puzzles can take a few seconds on some phones.</p>
  </div>
</template>

<style scoped>
/* The card is as big as the board it stands in for: a square the width of the page. */
.daily-creating__card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.125rem;
  box-sizing: border-box;
  aspect-ratio: 1;
  padding: 1.5rem;
}

.daily-creating__text {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
  text-align: center;
}

.daily-creating__bar {
  width: min(13.75rem, 100%);
}

.daily-creating__note {
  margin: 0.875rem 0 0;
  line-height: 1.4;
}
</style>
