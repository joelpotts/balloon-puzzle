<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';

import { useTheme } from '../composables/useTheme';
import { useDailyStore } from '../stores/dailyStore';
import { useGameStore } from '../stores/gameStore';
import ModalDialog from './ModalDialog.vue';

defineProps<{
  /** "Copied!" after a share, shown here because the page behind the modal is inert. */
  shareNotice: string | null;
}>();

const emit = defineEmits<{
  close: [];
  shareResult: [];
  sharePuzzle: [];
}>();

const router = useRouter();
const { theme, strings } = useTheme();
const game = useGameStore();
const daily = useDailyStore();

const isDaily = computed(() => game.source?.kind === 'daily');

// "New puzzle" goes to the home screen, where the New puzzle panel starts the next game.
function handleNavigate(): void {
  void router.push('/');
}
</script>

<template>
  <ModalDialog
    labelledBy="win-dialog-title"
    @close="emit('close')"
  >
    <component
      :is="theme.WinEffect"
      v-if="theme.WinEffect"
    />
    <h2
      id="win-dialog-title"
      tabindex="-1"
    >
      Solved!
    </h2>
    <p
      v-if="isDaily"
      class="win-dialog-streak"
    >
      <span aria-hidden="true">{{ strings.streakGlyph }}</span>
      Daily streak: {{ daily.currentStreak }}
    </p>
    <div class="win-dialog-actions">
      <button
        v-if="isDaily"
        type="button"
        @click="emit('shareResult')"
      >
        Share result
      </button>
      <button
        type="button"
        @click="emit('sharePuzzle')"
      >
        Share puzzle
      </button>
      <button
        type="button"
        @click="handleNavigate"
      >
        New puzzle
      </button>
      <button
        type="button"
        @click="handleNavigate"
      >
        Home
      </button>
      <button
        type="button"
        @click="emit('close')"
      >
        View board
      </button>
    </div>
    <p
      class="win-dialog-notice"
      role="status"
    >
      {{ shareNotice ?? '' }}
    </p>
  </ModalDialog>
</template>

<style scoped>
h2 {
  margin-top: 0;
}

.win-dialog-notice {
  min-height: 1.5em;
  margin-bottom: 0;
}

.win-dialog-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

button {
  min-height: 2.75rem;
  padding: 0 1rem;
}
</style>
