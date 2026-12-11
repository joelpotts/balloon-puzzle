<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';

import { parseImportCode } from '../../newPuzzle/parseImportCode';
import PlayIcon from '../play/PlayIcon.vue';
import UiButton from '../ui/UiButton.vue';

const router = useRouter();

const text = ref('');
const errorMessage = ref<string | null>(null);

function handleSubmit(): void {
  const result = parseImportCode(text.value);
  if (!result.ok) {
    errorMessage.value = result.message;
    return;
  }
  errorMessage.value = null;
  void router.push(`/p/${result.code}`);
}
</script>

<template>
  <form
    class="import-code-field"
    @submit.prevent="handleSubmit"
  >
    <h2>Open a shared puzzle</h2>
    <label for="import-code">Puzzle code or link</label>
    <div class="import-row">
      <input
        id="import-code"
        v-model="text"
        class="import-input"
        :class="{ 'import-input--invalid': errorMessage !== null }"
        type="text"
        inputmode="url"
        autocomplete="off"
        autocapitalize="off"
        autocorrect="off"
        spellcheck="false"
        :aria-invalid="errorMessage !== null"
        :aria-describedby="errorMessage === null ? undefined : 'import-code-error'"
      />
      <UiButton
        type="submit"
        variant="ink"
        :size="52"
      >
        Open
      </UiButton>
    </div>
    <p
      v-if="errorMessage !== null"
      id="import-code-error"
      class="import-error"
      role="alert"
    >
      <PlayIcon
        name="warning"
        :size="18"
      />
      {{ errorMessage }}
    </p>
  </form>
</template>

<style scoped>
h2 {
  margin: 0 0 0.75rem;
  font-size: var(--text-section);
}

label {
  font-size: 0.9375rem;
  font-weight: 700;
}

.import-row {
  display: flex;
  gap: 0.625rem;
  margin-top: 0.5rem;
}

.import-input {
  flex: 1;
  min-width: 0;
  min-height: 3.25rem;
  padding: 0 0.875rem;
  border: var(--border);
  border-radius: var(--radius-control);
  background: var(--color-paper);
  color: var(--color-ink);
  font: inherit;
}

/* A thicker border, not only a colour, marks the invalid field. */
.import-input--invalid {
  border-width: 3px;
}

.import-error {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  margin: 0.5rem 0 0;
  font-size: 0.9375rem;
  font-weight: 600;
}
</style>
