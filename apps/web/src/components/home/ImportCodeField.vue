<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';

import { parseImportCode } from '../../newPuzzle/parseImportCode';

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
        type="text"
        autocomplete="off"
        spellcheck="false"
        :aria-invalid="errorMessage !== null"
        :aria-describedby="errorMessage === null ? undefined : 'import-code-error'"
      />
      <button type="submit">Open</button>
    </div>
    <p
      v-if="errorMessage !== null"
      id="import-code-error"
      role="alert"
    >
      {{ errorMessage }}
    </p>
  </form>
</template>

<style scoped>
h2 {
  margin-top: 0;
}

.import-row {
  display: flex;
  gap: 0.5rem;
  margin-top: 0.25rem;
}

input {
  flex: 1;
  min-width: 0;
  min-height: 2.75rem;
  padding: 0 0.75rem;
}

button {
  min-height: 2.75rem;
  padding: 0 1rem;
}
</style>
