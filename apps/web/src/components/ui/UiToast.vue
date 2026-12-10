<script setup lang="ts">
import { onScopeDispose, watch } from 'vue';

interface Props {
  message: string;
  /** How long the toast stays before it asks to be dismissed. */
  durationMs?: number;
}

const { message, durationMs = 3000 } = defineProps<Props>();

const emit = defineEmits<{
  dismiss: [];
}>();

let timer: ReturnType<typeof setTimeout> | undefined;

function startTimer(): void {
  clearTimeout(timer);
  timer = setTimeout(() => emit('dismiss'), durationMs);
}

// A new message restarts the clock, so a quick second toast is not cut short.
watch(() => message, startTimer, { immediate: true });
onScopeDispose(() => clearTimeout(timer));
</script>

<template>
  <div class="ui-toast-anchor">
    <p
      class="ui-toast"
      role="status"
    >
      {{ message }}
    </p>
  </div>
</template>

<style scoped>
/* Sits above the bottom controls: a page can raise it with --toast-bottom. */
.ui-toast-anchor {
  position: fixed;
  inset-inline: 0;
  bottom: calc(var(--toast-bottom, 5rem) + env(safe-area-inset-bottom, 0px));
  display: flex;
  justify-content: center;
  padding-inline: 1rem;
  pointer-events: none;
  z-index: 20;
}

.ui-toast {
  margin: 0;
  padding: 0.625rem 1.25rem;
  border: var(--border);
  border-radius: 999px;
  background: var(--color-ink);
  box-shadow: 3px 3px 0 var(--color-accent);
  color: var(--color-paper);
  font-weight: 600;
}
</style>
