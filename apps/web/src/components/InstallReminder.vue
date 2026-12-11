<script setup lang="ts">
import { useTheme } from '../composables/useTheme';
import { INSTALL_HELP_TEXT, useInstallPrompt } from '../pwa/installPrompt';
import UiButton from './ui/UiButton.vue';
import UiCard from './ui/UiCard.vue';

const emit = defineEmits<{
  dismiss: [];
}>();

const { strings } = useTheme();
const { canPrompt, helpKind, promptInstall } = useInstallPrompt();
</script>

<template>
  <UiCard
    class="install-reminder"
    labelledBy="install-reminder-label"
  >
    <h2
      id="install-reminder-label"
      class="install-reminder-label"
    >
      Play offline
    </h2>
    <p class="install-reminder-text">
      Install {{ strings.appTitle }} as an app to play without a connection and open it from your
      home screen.
    </p>
    <p
      v-if="!canPrompt"
      class="install-reminder-text"
    >
      {{ INSTALL_HELP_TEXT[helpKind] }}
    </p>
    <p class="install-reminder-actions">
      <UiButton
        v-if="canPrompt"
        variant="primary"
        :size="44"
        @click="promptInstall"
      >
        Install
      </UiButton>
      <UiButton
        :size="44"
        @click="emit('dismiss')"
      >
        Not now
      </UiButton>
    </p>
  </UiCard>
</template>

<style scoped>
.install-reminder {
  padding-block: 0.75rem;
}

.install-reminder-label {
  margin: 0;
  font-size: var(--text-label);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.install-reminder-text {
  margin: 0.25rem 0 0;
  font-size: 0.9375rem;
}

.install-reminder-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.625rem;
  margin: 0.625rem 0 0;
}

.install-reminder-actions > * {
  flex: 1 1 0;
  justify-content: center;
}
</style>
