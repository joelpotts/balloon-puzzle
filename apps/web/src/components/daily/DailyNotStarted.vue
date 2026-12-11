<script setup lang="ts">
import { DAILY_EPOCH } from '@game/engine';

import { formatLongDate } from '../../daily/formatDaily';
import PlayIcon from '../play/PlayIcon.vue';
import PlayRandomButton from './PlayRandomButton.vue';

const startDate = formatLongDate(DAILY_EPOCH);
</script>

<template>
  <div class="daily-not-started">
    <PlayIcon
      name="screen"
      :size="72"
    />
    <h1 class="daily-not-started__title">The first daily is on its way</h1>
    <p class="daily-not-started__body">
      Daily puzzles start on {{ startDate }}. Your device’s date is earlier than that.
    </p>
    <PlayRandomButton variant="primary" />
  </div>
</template>

<style scoped>
.daily-not-started {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 1rem;
  min-height: 65dvh;
  padding: 0 0.5rem;
}

.daily-not-started__title {
  margin: 0;
  font-size: 2.125rem;
  line-height: 1.05;
  letter-spacing: -0.03em;
}

.daily-not-started__body {
  margin: 0;
  font-size: 1.0625rem;
  line-height: 1.45;
}
</style>
