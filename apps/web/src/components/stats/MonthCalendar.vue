<script setup lang="ts">
import { WEEKDAY_NAMES } from '../../daily/formatDaily';
import type { CalendarDay, CalendarDayStatus, CalendarWeek } from '../../daily/monthCalendar';

interface Props {
  weeks: CalendarWeek[];
  /** The month's name, used as the table caption. */
  title: string;
}

defineProps<Props>();

/** Each status has a symbol and words, so none is told apart by colour alone. */
const STATUS_SYMBOL: Record<CalendarDayStatus, string> = {
  'solved-on-day': '✓',
  'solved-later': '↻',
  missed: '✗',
  open: '•',
  unavailable: '',
};

const STATUS_TEXT: Record<CalendarDayStatus, string> = {
  'solved-on-day': 'solved on the day',
  'solved-later': 'solved later',
  missed: 'missed',
  open: 'not solved yet',
  unavailable: 'no puzzle',
};

function labelOf(day: CalendarDay): string {
  return `${day.date}, ${STATUS_TEXT[day.status]}`;
}
</script>

<template>
  <table class="month-calendar">
    <caption>
      {{
        title
      }}
    </caption>
    <thead>
      <tr>
        <th
          v-for="name in WEEKDAY_NAMES"
          :key="name"
          scope="col"
          :abbr="name"
        >
          {{ name.slice(0, 3) }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="week in weeks"
        :key="week.find((day) => day !== null)?.date"
      >
        <template
          v-for="(day, index) in week"
          :key="day?.date ?? `blank-${index}`"
        >
          <td v-if="day === null" />
          <td
            v-else
            :class="`calendar-day calendar-day--${day.status}`"
          >
            <RouterLink
              v-if="day.isPlayable"
              :to="`/daily/${day.date}`"
              :aria-label="labelOf(day)"
            >
              {{ day.dayOfMonth }}
              <span aria-hidden="true">{{ STATUS_SYMBOL[day.status] }}</span>
            </RouterLink>
            <span v-else>{{ day.dayOfMonth }}</span>
          </td>
        </template>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.month-calendar {
  border-collapse: collapse;
  width: 100%;
  max-width: 28rem;
  text-align: center;
}

caption {
  font-weight: 700;
  padding-bottom: 0.5rem;
}

td {
  padding: 0;
  border: 1px solid var(--board-bg);
}

td a,
td span {
  display: block;
  min-height: 2.75rem;
  padding: 0.25rem;
}

.calendar-day--solved-on-day {
  background: var(--board-bg);
  font-weight: 700;
}

.calendar-day--solved-later {
  border-style: dashed;
}
</style>
