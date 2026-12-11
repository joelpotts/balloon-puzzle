<script setup lang="ts">
import { watch } from 'vue';

import { useAnnouncer } from '../composables/useAnnouncer';
import { useAppUpdate } from '../pwa/appUpdate';
import UiButton from './ui/UiButton.vue';
import UiCard from './ui/UiCard.vue';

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
  <UiCard
    v-if="isUpdateReady"
    variant="highlight"
    as="aside"
    aria-label="App update"
    class="update-banner"
  >
    <p class="update-banner__text">{{ UPDATE_MESSAGE }} &mdash;</p>
    <UiButton
      :size="44"
      @click="handleReload"
    >
      Reload
    </UiButton>
  </UiCard>
</template>

<style scoped>
.update-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  margin-top: 0.5rem;
}

.update-banner__text {
  margin: 0;
  font-weight: 700;
}
</style>
