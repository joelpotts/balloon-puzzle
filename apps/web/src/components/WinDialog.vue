<script setup lang="ts">
import { useRouter } from 'vue-router';

import { useTheme } from '../composables/useTheme';
import ModalDialog from './ModalDialog.vue';

const emit = defineEmits<{
  close: [];
}>();

const router = useRouter();
const { theme } = useTheme();

// BP-28 gives "New puzzle" its own route; until then both buttons lead to the home page.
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
    <div class="win-dialog-actions">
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
  </ModalDialog>
</template>

<style scoped>
h2 {
  margin-top: 0;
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
