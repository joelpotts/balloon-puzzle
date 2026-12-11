<script setup lang="ts">
import { computed } from 'vue';

import { useIsDesktop } from '../../composables/useMediaQuery';
import PlayChips from '../play/PlayChips.vue';
import { playHeading, playMeta } from '../play/playHeading';
import PlayTitle from '../play/PlayTitle.vue';

interface Props {
  /** The daily's date, or `null` while the route is still being resolved. */
  date: string | null;
}

const { date } = defineProps<Props>();

const isDesktop = useIsDesktop();

// The label, date and chip come from the schedule, so they show before the puzzle exists.
const heading = computed(() => (date === null ? null : playHeading(date, 0, null)));
// On desktop the difficulty sits in the meta line, as on the play screen, so the heading does not jump.
const meta = computed(() => (heading.value === null ? null : playMeta(heading.value, null)));
</script>

<template>
  <div class="daily-heading">
    <template v-if="heading !== null && meta !== null">
      <PlayTitle
        v-if="isDesktop"
        :label="meta.text"
        :spokenLabel="meta.spoken"
        :title="heading.desktopTitle"
        size="large"
      />
      <template v-else>
        <PlayTitle
          :label="heading.label"
          :title="heading.title"
        />
        <PlayChips
          :info="heading.difficulty"
          :streak="null"
        />
      </template>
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

.daily-heading__title {
  margin: 0;
  font-size: 1.875rem;
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.02em;
}
</style>
