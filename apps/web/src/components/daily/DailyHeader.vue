<script setup lang="ts">
import { computed } from 'vue';

import { dailyNumber, dailyParams } from '@game/engine';

import { useTheme } from '../../composables/useTheme';
import { formatDailyDate } from '../../daily/formatDaily';
import { useDailyStore } from '../../stores/dailyStore';

interface Props {
  /** The daily's date, `YYYY-MM-DD`. */
  date: string;
}

const { date } = defineProps<Props>();

const { strings } = useTheme();
const daily = useDailyStore();

const params = computed(() => dailyParams(date));
const number = computed(() => dailyNumber(date));
const dayWord = computed(() => (daily.currentStreak === 1 ? 'day' : 'days'));
</script>

<template>
  <div class="daily-header">
    <p class="daily-meta">
      <span>{{ formatDailyDate(date) }}</span>
      <span>#{{ number }}</span>
      <span>{{ params.size }}×{{ params.size }} {{ params.tier }}</span>
    </p>
    <p class="daily-streak">
      <span aria-hidden="true">{{ strings.streakGlyph }}</span>
      Streak: {{ daily.currentStreak }} {{ dayWord }}
    </p>
  </div>
</template>

<style scoped>
.daily-header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.25rem 1.5rem;
  margin: 0.5rem 0;
}

p {
  margin: 0;
}

.daily-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  font-weight: 700;
}
</style>
