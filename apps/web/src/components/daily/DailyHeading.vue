<script setup lang="ts">
import { computed } from 'vue';

import PlayChips from '../play/PlayChips.vue';
import { playHeading } from '../play/playHeading';

interface Props {
  /** The daily's date, or `null` while the route is still being resolved. */
  date: string | null;
}

const { date } = defineProps<Props>();

// The label, date and chip come from the schedule, so they show before the puzzle exists.
const heading = computed(() => (date === null ? null : playHeading(date, 0, null)));
</script>

<template>
  <div class="daily-heading">
    <template v-if="heading !== null">
      <p class="daily-heading__label">{{ heading.label }}</p>
      <h1 class="daily-heading__title">{{ heading.title }}</h1>
      <PlayChips
        :info="heading.difficulty"
        :streak="null"
      />
    </template>
    <h1
      v-else
      class="daily-heading__title"
    >
      Daily puzzle
    </h1>
  </div>
</template>

<style scoped>
.daily-heading {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}

.daily-heading__label {
  margin: 0 0 -0.5rem;
  font-size: var(--text-label);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.daily-heading__title {
  margin: 0;
  font-size: 1.875rem;
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.02em;
}
</style>
