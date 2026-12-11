<script setup lang="ts">
import { computed, ref } from 'vue';

import { DAILY_EPOCH } from '@game/engine';

import MonthCalendar from '../components/stats/MonthCalendar.vue';
import UiCard from '../components/ui/UiCard.vue';
import { formatElapsed } from '../composables/useGameTimer';
import { useTheme } from '../composables/useTheme';
import { averageTimeByWeekday } from '../daily/dailyResults';
import { WEEKDAY_NAMES } from '../daily/formatDaily';
import { buildMonthCalendar } from '../daily/monthCalendar';
import { monthIndexOf, monthName, monthNavLabels, yearAndMonthOf } from '../daily/monthNav';
import { weekdaySchedule } from '../daily/weekdaySchedule';
import { useDailyStore } from '../stores/dailyStore';

const SHORT_WEEKDAY_LENGTH = 3;

const { theme } = useTheme();
const daily = useDailyStore();

const firstMonth = monthIndexOf(DAILY_EPOCH);
const latestMonth = computed(() => monthIndexOf(daily.today));
const shownMonth = ref(monthIndexOf(daily.today));

const weeks = computed(() => {
  const { year, month } = yearAndMonthOf(shownMonth.value);
  return buildMonthCalendar({
    year,
    month,
    results: daily.results,
    today: daily.today,
    first: DAILY_EPOCH,
  });
});
const navLabels = computed(() => monthNavLabels(shownMonth.value, firstMonth, latestMonth.value));

const schedule = weekdaySchedule();
const weekdayRows = computed(() =>
  averageTimeByWeekday(daily.results).map((timeMs, index) => ({
    name: (WEEKDAY_NAMES[index] ?? '').slice(0, SHORT_WEEKDAY_LENGTH),
    fullName: WEEKDAY_NAMES[index] ?? '',
    schedule: schedule[index] ?? '',
    average: timeMs === null ? null : formatElapsed(timeMs),
  })),
);

function days(count: number): string {
  return `${count} ${count === 1 ? 'day' : 'days'}`;
}
</script>

<template>
  <section class="stats-view">
    <header>
      <h1>Stats</h1>
      <p>Daily puzzles only.</p>
    </header>

    <UiCard
      variant="accent"
      labelledBy="streak-label"
      class="streak-card"
    >
      <div>
        <p
          id="streak-label"
          class="streak-card__label"
        >
          Current streak
        </p>
        <p class="streak-card__value">{{ days(daily.currentStreak) }}</p>
      </div>
      <component
        :is="theme.StreakIllustration"
        v-if="theme.StreakIllustration"
      />
    </UiCard>

    <dl class="stat-tiles">
      <UiCard
        as="div"
        class="stat-tile"
      >
        <dt>Longest streak</dt>
        <dd>{{ days(daily.maxStreak) }}</dd>
      </UiCard>
      <UiCard
        as="div"
        class="stat-tile"
      >
        <dt>Dailies solved</dt>
        <dd>{{ daily.solvedCount }}</dd>
      </UiCard>
    </dl>

    <MonthCalendar
      :weeks="weeks"
      :title="monthName(shownMonth)"
      :today="daily.today"
      :navLabels="navLabels"
      :canGoBack="shownMonth > firstMonth"
      :canGoForward="shownMonth < latestMonth"
      @previous="shownMonth -= 1"
      @next="shownMonth += 1"
    />

    <UiCard labelledBy="average-title">
      <template #heading>
        <h2 id="average-title">Average time by weekday</h2>
      </template>
      <p class="average-note">Each weekday has its own size and difficulty.</p>
      <dl class="average-list">
        <div
          v-for="row in weekdayRows"
          :key="row.name"
        >
          <dt>
            <span aria-hidden="true">{{ row.name }}</span>
            <span class="visually-hidden">{{ row.fullName }}</span>
          </dt>
          <dd class="average-list__schedule">{{ row.schedule }}</dd>
          <dd :class="['average-list__time', { 'average-list__time--none': row.average === null }]">
            {{ row.average ?? 'none' }}
          </dd>
        </div>
      </dl>
    </UiCard>
  </section>
</template>

<style scoped>
.stats-view {
  display: grid;
  gap: 1.125rem;
  max-width: 28rem;
}

h1 {
  margin: 0;
  font-size: var(--text-page-title);
  line-height: 1.1;
  letter-spacing: -0.03em;
}

header p {
  margin: 0.25rem 0 0;
}

.streak-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.streak-card__label {
  margin: 0;
  font-size: var(--text-label);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.streak-card__value {
  margin: 0.25rem 0 0;
  font-size: 3.25rem;
  line-height: 1;
  font-weight: 700;
  letter-spacing: -0.04em;
}

.stat-tiles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
  margin: 0;
}

.stat-tiles .stat-tile {
  display: flex;
  flex-direction: column-reverse;
  gap: 2px;
  padding: 0.75rem 0.875rem;
  box-shadow: none;
}

.stat-tile dt {
  font-size: 0.875rem;
  font-weight: 600;
}

.stat-tile dd {
  margin: 0;
  font-size: 1.875rem;
  font-weight: 700;
}

.average-note {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.4;
}

.average-list {
  display: flex;
  flex-direction: column;
  margin: 0.625rem 0 0;
}

.average-list > div {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  min-height: 40px;
  border-bottom: 1px solid color-mix(in srgb, var(--color-ink) 20%, transparent);
}

.average-list > div:last-child {
  border-bottom: 0;
}

.average-list dt {
  width: 2.75rem;
  font-weight: 700;
}

.average-list dd {
  margin: 0;
}

.average-list__schedule {
  flex: 1;
  font-size: 0.875rem;
  font-weight: 500;
}

.average-list__time {
  font-size: 1.0625rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.average-list__time--none {
  color: var(--color-muted);
}
</style>
