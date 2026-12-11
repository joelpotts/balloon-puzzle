<script setup lang="ts">
import { ref, useId } from 'vue';

import { INSTALL_HELP_TEXT, useInstallPrompt } from '../pwa/installPrompt';
import PlayIcon from './play/PlayIcon.vue';
import UiButton from './ui/UiButton.vue';
import UiCard from './ui/UiCard.vue';
import UiIconButton from './ui/UiIconButton.vue';

const emit = defineEmits<{
  dismiss: [];
}>();

const { canPrompt, helpKind, promptInstall } = useInstallPrompt();

/** Where the browser has no install prompt, "How?" opens one line of instructions under the row. */
const isHelpOpen = ref(false);
const helpId = useId();
</script>

<!--
  One compact row above the board, so it costs the board little height: the message, then Install
  (or "How?" where the browser offers no install prompt), then a close button that means "Not now".
-->
<template>
  <UiCard
    class="install-reminder"
    labelledBy="install-reminder-label"
  >
    <div class="install-reminder-row">
      <p
        id="install-reminder-label"
        class="install-reminder-text"
      >
        <strong>Play offline:</strong> install it
      </p>
      <UiButton
        v-if="canPrompt"
        variant="primary"
        :size="44"
        @click="promptInstall"
      >
        Install
      </UiButton>
      <UiButton
        v-else
        :size="44"
        :aria-expanded="isHelpOpen"
        :aria-controls="helpId"
        @click="isHelpOpen = !isHelpOpen"
      >
        How?
      </UiButton>
      <UiIconButton
        label="Not now"
        @click="emit('dismiss')"
      >
        <PlayIcon
          name="close"
          :size="20"
        />
      </UiIconButton>
    </div>
    <p
      v-if="!canPrompt"
      v-show="isHelpOpen"
      :id="helpId"
      class="install-reminder-help"
    >
      {{ INSTALL_HELP_TEXT[helpKind] }}
    </p>
  </UiCard>
</template>

<style scoped>
.install-reminder {
  padding: 0.5rem 0.5rem 0.5rem 1rem;
}

.install-reminder-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.install-reminder-text {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  font-size: 0.875rem;
}

.install-reminder-help {
  margin: 0.5rem 0.5rem 0.25rem 0;
  font-size: 0.9375rem;
}
</style>
