<script setup lang="ts">
import { computed } from 'vue';

import { calendarDayLabel } from '../../daily/formatDaily';
import type { CalendarDay, CalendarDayStatus, CalendarWeek } from '../../daily/monthCalendar';
import type { MonthNavLabels } from '../../daily/monthNav';
import UiCard from '../ui/UiCard.vue';
import UiIconButton from '../ui/UiIconButton.vue';

interface Props {
  weeks: CalendarWeek[];
  /** The month's name, e.g. "December 2026". */
  title: string;
  /** Today as `YYYY-MM-DD`, marked with `aria-current="date"`. */
  today: string;
  /** Accessible names of the month buttons, naming the month each leads to. */
  navLabels: MonthNavLabels;
  canGoBack: boolean;
  canGoForward: boolean;
}

const { weeks, title, today, navLabels, canGoBack, canGoForward } = defineProps<Props>();

const emit = defineEmits<{
  previous: [];
  next: [];
}>();

/** Weekday letters, Monday first. They repeat the grid's columns for sighted users only. */
const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

/** The legend: every status has its own shape, so none relies on colour. */
const LEGEND: { status: CalendarDayStatus; text: string }[] = [
  { status: 'solved-on-day', text: 'Solved on the day' },
  { status: 'solved-later', text: 'Solved later' },
  { status: 'missed', text: 'Missed' },
  { status: 'open', text: 'Open today' },
  { status: 'unavailable', text: 'No puzzle' },
];

/** The month's cells in reading order; `null` is a blank before or after the month. */
const cells = computed(() => weeks.flat());

function labelOf(day: CalendarDay): string {
  return calendarDayLabel(day.date, day.status, day.date === today);
}
</script>

<template>
  <UiCard
    class="month-calendar"
    labelledBy="calendar-title"
  >
    <div class="month-calendar__header">
      <UiIconButton
        :label="navLabels.previous"
        :disabled="!canGoBack"
        @click="emit('previous')"
      >
        <svg
          viewBox="0 0 24 24"
          class="month-calendar__chevron"
          aria-hidden="true"
          focusable="false"
        >
          <path d="m15 6-6 6 6 6" />
        </svg>
      </UiIconButton>
      <h2
        id="calendar-title"
        aria-live="polite"
        class="month-calendar__title"
      >
        {{ title }}
      </h2>
      <UiIconButton
        :label="navLabels.next"
        :disabled="!canGoForward"
        @click="emit('next')"
      >
        <svg
          viewBox="0 0 24 24"
          class="month-calendar__chevron"
          aria-hidden="true"
          focusable="false"
        >
          <path d="m9 6 6 6-6 6" />
        </svg>
      </UiIconButton>
    </div>

    <div
      class="month-calendar__weekdays"
      aria-hidden="true"
    >
      <span
        v-for="(letter, index) in WEEKDAY_LETTERS"
        :key="index"
      >
        {{ letter }}
      </span>
    </div>

    <ol class="month-calendar__days">
      <template
        v-for="(day, index) in cells"
        :key="day?.date ?? `blank-${index}`"
      >
        <li
          v-if="day === null"
          aria-hidden="true"
        />
        <li v-else>
          <RouterLink
            v-if="day.isPlayable"
            :to="`/daily/${day.date}`"
            :aria-label="labelOf(day)"
            :aria-current="day.date === today ? 'date' : undefined"
            :class="['day', `day--${day.status}`]"
          >
            {{ day.dayOfMonth }}
          </RouterLink>
          <span
            v-else
            :class="['day', 'day--unavailable']"
          >
            <span aria-hidden="true">{{ day.dayOfMonth }}</span>
            <span class="visually-hidden">{{ labelOf(day) }}</span>
          </span>
        </li>
      </template>
    </ol>

    <ul
      class="month-calendar__legend"
      aria-label="What the days mean"
    >
      <li
        v-for="item in LEGEND"
        :key="item.status"
      >
        <span
          :class="['swatch', `day--${item.status}`]"
          aria-hidden="true"
        >
          {{ item.status === 'unavailable' ? '0' : '' }}
        </span>
        {{ item.text }}
      </li>
    </ul>
    <p class="month-calendar__note">
      Tap a day to play it. Solving an old day doesn’t add to your streak.
    </p>
  </UiCard>
</template>

<style scoped>
.month-calendar {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding-inline: 0.75rem;
}

.month-calendar__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.month-calendar__title {
  margin: 0;
  font-size: 1.25rem;
}

.month-calendar__chevron {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentcolor;
  stroke-width: 2.75;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.month-calendar__weekdays,
.month-calendar__days {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}

.month-calendar__weekdays {
  text-align: center;
  font-size: var(--text-label);
  font-weight: 700;
}

.month-calendar__days {
  margin: 0;
  padding: 0;
  list-style: none;
}

.month-calendar__days li {
  display: flex;
  justify-content: center;
}

/* One shape per status. Colour only adds to it, so the shapes also read in grayscale. */
.day {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 42px;
  aspect-ratio: 1;
  color: var(--color-ink);
  font-weight: 700;
  text-decoration: none;
}

.day--solved-on-day {
  border: var(--border);
  border-radius: 50%;
  background: var(--color-accent);
}

.day--solved-later {
  border: 4px double var(--color-ink);
  border-radius: 50%;
  background: var(--color-paper);
}

.day--missed {
  border: 2px dashed var(--color-muted);
  border-radius: 50%;
  background: var(--color-paper);
}

.day--open {
  border: 3px solid var(--color-ink);
  border-radius: 8px;
  background: var(--color-highlight);
}

.day--unavailable {
  color: var(--color-muted);
  font-weight: 500;
}

.month-calendar__legend {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem 0.75rem;
  margin: 0.25rem 0 0;
  padding: 0.875rem 0.25rem 0;
  border-top: var(--border);
  list-style: none;
  font-size: 0.875rem;
  font-weight: 600;
}

.month-calendar__legend li {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.swatch {
  flex: none;
  width: 26px;
  max-width: 26px;
  height: 26px;
  font-size: 0.8125rem;
}

.month-calendar__note {
  margin: 0;
  padding: 0 0.25rem;
  font-size: 0.875rem;
  line-height: 1.4;
}
</style>
