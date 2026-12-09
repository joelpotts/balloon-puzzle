<script setup lang="ts">
import { computed } from 'vue';

import { DAILY_EPOCH, dailyNumber, dailyParams } from '@game/engine';

import { useTheme } from '../../composables/useTheme';
import { formatElapsed } from '../../composables/useGameTimer';
import { formatDailyDate } from '../../daily/formatDaily';
import { loadGamesIndex } from '../../persistence/storage';
import { useDailyStore } from '../../stores/dailyStore';

const { strings } = useTheme();
const daily = useDailyStore();

/** False before the first daily exists (OPEN-QUESTION Q9: the launch date is a placeholder). */
const hasStarted = computed(() => daily.today >= DAILY_EPOCH);
const params = computed(() => dailyParams(daily.today));
const number = computed(() => dailyNumber(daily.today));
const hasProgress = computed(() =>
  loadGamesIndex().some((entry) => entry.key === `daily-${daily.today}` && !entry.completed),
);

const status = computed(() => {
  if (daily.todayResult?.solved === true) {
    return `Solved ✓ ${formatElapsed(daily.todayResult.timeMs)}`;
  }
  return hasProgress.value ? 'In progress' : 'Not played yet';
});

const linkText = computed(() => {
  if (daily.todayResult?.solved === true) {
    return 'View';
  }
  return hasProgress.value ? 'Continue' : 'Play';
});
</script>

<template>
  <section
    class="daily-card"
    aria-labelledby="daily-title"
  >
    <h2 id="daily-title">Daily puzzle</h2>
    <p v-if="!hasStarted">Today's puzzle isn't available yet</p>
    <template v-else>
      <p class="daily-meta">
        <span>{{ formatDailyDate(daily.today) }}</span>
        <span>#{{ number }}</span>
        <span>{{ params.size }}×{{ params.size }} {{ params.tier }}</span>
      </p>
      <p class="daily-status">{{ status }}</p>
      <p class="daily-streak">
        <span aria-hidden="true">{{ strings.streakGlyph }}</span>
        Streak: {{ daily.currentStreak }}
        {{ daily.currentStreak === 1 ? 'day' : 'days' }}
      </p>
      <RouterLink
        class="daily-link"
        to="/daily"
      >
        {{ linkText }}
      </RouterLink>
    </template>
  </section>
</template>

<style scoped>
h2 {
  margin-top: 0;
}

.daily-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  font-weight: 700;
}

.daily-link {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  padding: 0 1rem;
  border: 2px solid var(--page-fg);
  border-radius: 0.5rem;
}
</style>
