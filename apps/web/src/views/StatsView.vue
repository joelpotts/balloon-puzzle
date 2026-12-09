<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import { DAILY_EPOCH } from '@game/engine';

import MonthCalendar from '../components/stats/MonthCalendar.vue';
import { formatElapsed } from '../composables/useGameTimer';
import { useTheme } from '../composables/useTheme';
import { averageTimeByWeekday } from '../daily/dailyResults';
import { WEEKDAY_NAMES, formatMonth } from '../daily/formatDaily';
import { buildMonthCalendar } from '../daily/monthCalendar';
import { useDailyStore } from '../stores/dailyStore';

const MONTHS_PER_YEAR = 12;

const { strings } = useTheme();
const daily = useDailyStore();

/** The month on show as a `YYYY-MM` index: year * 12 + (month - 1). */
function monthIndexOf(isoDate: string): number {
  return Number(isoDate.slice(0, 4)) * MONTHS_PER_YEAR + Number(isoDate.slice(5, 7)) - 1;
}

const firstDate = computed(() => daily.manifest?.first ?? DAILY_EPOCH);
const shownMonth = ref(monthIndexOf(daily.today));
const latestMonth = computed(() => monthIndexOf(daily.today));

const shownYear = computed(() => Math.floor(shownMonth.value / MONTHS_PER_YEAR));
const shownMonthNumber = computed(() => (shownMonth.value % MONTHS_PER_YEAR) + 1);
const monthTitle = computed(() => formatMonth(shownYear.value, shownMonthNumber.value));
const weeks = computed(() =>
  buildMonthCalendar({
    year: shownYear.value,
    month: shownMonthNumber.value,
    results: daily.results,
    today: daily.today,
    first: firstDate.value,
  }),
);
const weekdayRows = computed(() =>
  averageTimeByWeekday(daily.results).map((timeMs, index) => ({
    name: WEEKDAY_NAMES[index],
    average: timeMs === null ? '–' : formatElapsed(timeMs),
  })),
);
const canGoBack = computed(() => shownMonth.value > monthIndexOf(firstDate.value));
const canGoForward = computed(() => shownMonth.value < latestMonth.value);

function handlePreviousMonth(): void {
  shownMonth.value -= 1;
}

function handleNextMonth(): void {
  shownMonth.value += 1;
}

onMounted(() => {
  if (daily.manifest === null) {
    void daily.loadManifest();
  }
});
</script>

<template>
  <section class="stats-view">
    <h1>Stats</h1>
    <dl class="stat-list">
      <div>
        <dt>Current streak</dt>
        <dd>
          <span aria-hidden="true">{{ strings.streakGlyph }}</span>
          {{ daily.currentStreak }}
        </dd>
      </div>
      <div>
        <dt>Max streak</dt>
        <dd>{{ daily.maxStreak }}</dd>
      </div>
      <div>
        <dt>Dailies solved</dt>
        <dd>{{ daily.solvedCount }}</dd>
      </div>
    </dl>

    <h2>Average time per weekday</h2>
    <table class="weekday-table">
      <thead>
        <tr>
          <th scope="col">Weekday</th>
          <th scope="col">Average time</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in weekdayRows"
          :key="row.name"
        >
          <th scope="row">{{ row.name }}</th>
          <td>{{ row.average }}</td>
        </tr>
      </tbody>
    </table>

    <h2>Calendar</h2>
    <div class="calendar-nav">
      <button
        type="button"
        :disabled="!canGoBack"
        @click="handlePreviousMonth"
      >
        Previous month
      </button>
      <button
        type="button"
        :disabled="!canGoForward"
        @click="handleNextMonth"
      >
        Next month
      </button>
    </div>
    <MonthCalendar
      :weeks="weeks"
      :title="monthTitle"
    />
    <p class="calendar-legend">✓ solved on the day · ↻ solved later · ✗ missed · • open today</p>
  </section>
</template>

<style scoped>
.stats-view {
  display: grid;
  gap: 1rem;
  justify-items: start;
}

h1,
h2 {
  margin: 0;
}

.stat-list {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem 2rem;
  margin: 0;
}

.stat-list dt {
  font-size: 0.875rem;
}

.stat-list dd {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
}

.weekday-table {
  border-collapse: collapse;
}

.weekday-table th,
.weekday-table td {
  padding: 0.25rem 1rem 0.25rem 0;
  text-align: left;
  font-variant-numeric: tabular-nums;
}

.calendar-nav {
  display: flex;
  gap: 0.5rem;
}

.calendar-nav button {
  min-height: 2.75rem;
  padding: 0 1rem;
}

.calendar-legend {
  margin: 0;
}
</style>
