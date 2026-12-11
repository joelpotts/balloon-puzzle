<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';

import { Mark } from '@game/engine';

import { useSolvedSummary } from '../../composables/useSolvedSummary';
import { useTheme } from '../../composables/useTheme';
import { weekStrip } from '../../daily/weekStrip';
import { useDailyStore } from '../../stores/dailyStore';
import { useGameStore } from '../../stores/gameStore';
import UiButton from '../ui/UiButton.vue';
import UiCard from '../ui/UiCard.vue';
import UiSheet from '../ui/UiSheet.vue';
import UiToast from '../ui/UiToast.vue';
import { playHeading } from './playHeading';
import { winMeta } from './winMeta';

interface Props {
  /** "Copied!" or "Link copied!" after a share, shown here because the page behind is inert. */
  shareNotice: string | null;
}

defineProps<Props>();

const emit = defineEmits<{
  close: [];
  shareResult: [];
  sharePuzzle: [];
}>();

const router = useRouter();
const { theme, strings } = useTheme();
const game = useGameStore();
const daily = useDailyStore();
const { dailyDate, isTodaysDaily, timeText, streakText } = useSolvedSummary();

const meta = computed(() =>
  winMeta(
    playHeading(dailyDate.value, game.board?.puzzle.size ?? 0, game.analysis.grade?.tier ?? null),
    dailyDate.value !== null,
  ),
);
const week = computed(() =>
  dailyDate.value === null ? [] : weekStrip(dailyDate.value, daily.results, daily.today),
);

// The generator lives at #/new, which starts the next game.
function handleNewPuzzle(): void {
  void router.push('/new');
}

function handleDaily(): void {
  void router.push('/');
}
</script>

<template>
  <UiSheet
    modal
    class="win-sheet"
    variant="highlight"
    labelledBy="win-sheet-title"
    @close="emit('close')"
  >
    <div class="win-head">
      <h2
        id="win-sheet-title"
        class="win-title"
        tabindex="-1"
      >
        Solved!
      </h2>
      <component
        :is="theme.WinEffect"
        v-if="theme.WinEffect"
      />
    </div>
    <p class="win-meta">{{ meta }}</p>
    <dl class="win-stats">
      <UiCard
        class="win-stat"
        as="div"
      >
        <dt>Time</dt>
        <dd class="tabular">{{ timeText }}</dd>
      </UiCard>
      <UiCard
        class="win-stat"
        as="div"
      >
        <dt>Hints</dt>
        <dd>{{ game.hintsUsed }}</dd>
      </UiCard>
      <UiCard
        class="win-stat"
        as="div"
      >
        <dt>Checks</dt>
        <dd>{{ game.checksUsed }}</dd>
      </UiCard>
    </dl>
    <UiCard
      v-if="dailyDate !== null"
      class="win-week"
      as="div"
    >
      <p class="win-streak">
        <span aria-hidden="true">{{ strings.streakGlyph }}</span>
        {{ streakText }}
      </p>
      <ol
        class="week-strip"
        aria-label="This week"
      >
        <li
          v-for="day in week"
          :key="day.date"
          class="week-day"
          :aria-label="day.label"
        >
          <span
            class="week-day__letter"
            aria-hidden="true"
          >
            {{ day.letter }}
          </span>
          <span
            :class="[
              'week-day__box',
              `week-day__box--${day.status}`,
              { 'week-day__box--today': day.isToday },
            ]"
            aria-hidden="true"
          >
            <component
              :is="theme.PieceSkin"
              v-if="day.status === 'solved-on-day'"
              :width="1"
              :height="1"
              :state="Mark.UNKNOWN"
              :paletteIndex="0"
              :outlined="false"
            />
          </span>
        </li>
      </ol>
    </UiCard>
    <UiButton
      v-if="dailyDate !== null"
      class="win-wide"
      variant="primary"
      :size="52"
      @click="emit('shareResult')"
    >
      Share result
    </UiButton>
    <div class="win-pair">
      <UiButton @click="emit('sharePuzzle')">Share puzzle</UiButton>
      <UiButton @click="handleNewPuzzle">New puzzle</UiButton>
    </div>
    <UiButton
      v-if="!isTodaysDaily"
      class="win-wide"
      @click="handleDaily"
    >
      Today's daily
    </UiButton>
    <button
      type="button"
      class="win-link"
      @click="emit('close')"
    >
      Look at the solved board
    </button>
    <UiToast
      v-if="shareNotice !== null"
      :message="shareNotice"
    />
  </UiSheet>
</template>

<style scoped>
/* The sheet is the dialog itself; its children stack with one gap. */
.win-sheet {
  --toast-bottom: 0.75rem;

  display: flex;
  flex-direction: column;
  gap: 0.875rem;
}

.win-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.75rem;
}

.win-title {
  margin: 0;
  font-size: var(--text-win);
  font-weight: 700;
  letter-spacing: -0.04em;
  line-height: 0.95;
}

.win-meta {
  margin: 0;
  font-size: var(--text-body);
  font-weight: 500;
}

.win-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
  margin: 0;
}

.win-stats > .win-stat {
  display: flex;
  flex-direction: column-reverse;
  gap: 0.125rem;
  padding: 0.625rem 0.75rem;
  border-radius: var(--radius-control);
  box-shadow: none;
}

.win-stat dt {
  font-size: var(--text-label);
  font-weight: 600;
}

.win-stat dd {
  margin: 0;
  font-size: 1.625rem;
  font-weight: 700;
}

.win-sheet > .win-week {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  padding: 0.75rem;
  border-radius: var(--radius-control);
  box-shadow: none;
}

.win-streak {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 700;
}

.week-strip {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0.375rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.week-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
}

.week-day__letter {
  font-size: 0.75rem;
  font-weight: 700;
}

/* A dashed border marks a day that was missed or has not come yet; today's border is thick. */
.week-day__box {
  position: relative;
  box-sizing: border-box;
  width: 2.125rem;
  height: 2.125rem;
  border: 2px solid var(--color-ink);
  border-radius: 0.5rem;
  background: var(--color-paper);
}

.week-day__box--missed,
.week-day__box--future {
  border-style: dashed;
}

.week-day__box--today {
  border-width: 3px;
}

.win-wide {
  width: 100%;
}

.win-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;
}

.win-link {
  min-height: 2.75rem;
  border: 0;
  background: transparent;
  color: var(--color-ink);
  font: inherit;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 4px;
  cursor: pointer;
}
</style>
