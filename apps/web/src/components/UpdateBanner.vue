<script setup lang="ts">
import { watch } from 'vue';

import { useAnnouncer } from '../composables/useAnnouncer';
import { useAppUpdate } from '../pwa/appUpdate';

const UPDATE_MESSAGE = 'New version available';

const { isUpdateReady, reloadForUpdate } = useAppUpdate();
const { announce } = useAnnouncer();

function handleReload(): void {
  reloadForUpdate();
}

watch(isUpdateReady, (isReady) => {
  if (isReady) {
    announce(UPDATE_MESSAGE);
  }
});
</script>

<template>
  <div
    v-if="isUpdateReady"
    class="update-banner"
  >
    <span>{{ UPDATE_MESSAGE }} &mdash;</span>
    <button
      type="button"
      @click="handleReload"
    >
      Reload
    </button>
  </div>
</template>

<style scoped>
.update-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 0.5rem 1rem;
  background: var(--accent);
  color: #fff;
}

button {
  min-height: 2.75rem;
  padding: 0 1rem;
  border: 2px solid #fff;
  border-radius: 0.375rem;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

button:focus-visible {
  outline-color: #fff;
}
</style>
