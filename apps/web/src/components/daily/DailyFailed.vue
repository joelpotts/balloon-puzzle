<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue';

import type { DailyFailureReason } from '../../daily/useDailyPuzzle';
import PlayIcon from '../play/PlayIcon.vue';
import UiButton from '../ui/UiButton.vue';
import UiCard from '../ui/UiCard.vue';
import PlayRandomButton from './PlayRandomButton.vue';

interface Props {
  reason: DailyFailureReason;
  /** True for today's puzzle, false for an archive date. */
  isToday: boolean;
}

const { reason, isToday } = defineProps<Props>();

const emit = defineEmits<{
  retry: [];
}>();

const retryButton = useTemplateRef<InstanceType<typeof UiButton>>('retryButton');

const FAILURE_BODIES: Record<DailyFailureReason, string> = {
  TIMEOUT: 'It took too long on this device. Trying again usually works.',
  CANCELLED: 'You stopped it before it was ready.',
  ERROR: 'Something went wrong while making it.',
};

const title = computed(() =>
  isToday ? 'Today’s puzzle couldn’t be made' : 'This puzzle couldn’t be made',
);

// The Cancel button that led here is gone, so keyboard focus moves to the way forward.
onMounted(() => {
  (retryButton.value?.$el as HTMLElement | undefined)?.focus();
});
</script>

<template>
  <UiCard
    class="daily-failed"
    as="div"
    role="alert"
  >
    <PlayIcon
      name="warning"
      :size="40"
    />
    <h2 class="daily-failed__title">{{ title }}</h2>
    <p class="daily-failed__body">{{ FAILURE_BODIES[reason] }}</p>
    <UiButton
      ref="retryButton"
      variant="primary"
      :size="52"
      @click="emit('retry')"
    >
      Try again
    </UiButton>
    <PlayRandomButton showLastChoice />
  </UiCard>
</template>

<style scoped>
.daily-failed {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
  box-sizing: border-box;
  padding: 1.375rem 1.25rem;
}

.daily-failed__title {
  margin: 0;
  font-size: 1.625rem;
  line-height: 1.1;
  letter-spacing: -0.02em;
}

.daily-failed__body {
  margin: 0;
  line-height: 1.45;
}
</style>
