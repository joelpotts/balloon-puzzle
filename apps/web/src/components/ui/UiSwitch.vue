<script setup lang="ts">
import { useId } from 'vue';

import { useMotionReduced } from '../../composables/useMotionReduced';

interface Props {
  /** The visible label; it also names the switch. */
  label: string;
  description?: string;
  disabled?: boolean;
}

const { label, description = undefined, disabled = false } = defineProps<Props>();

const model = defineModel<boolean>({ required: true });

const isReduced = useMotionReduced();
const labelId = useId();
const descriptionId = useId();

function handleClick(): void {
  model.value = !model.value;
}
</script>

<template>
  <button
    type="button"
    role="switch"
    :aria-checked="model"
    :aria-labelledby="labelId"
    :aria-describedby="description === undefined ? undefined : descriptionId"
    :disabled="disabled"
    :class="['ui-switch', { 'ui-switch--on': model, 'ui-switch--still': isReduced }]"
    @click="handleClick"
  >
    <span class="ui-switch__text">
      <span
        :id="labelId"
        class="ui-switch__label"
        >{{ label }}</span
      >
      <span
        v-if="description !== undefined"
        :id="descriptionId"
        class="ui-switch__description"
        >{{ description }}</span
      >
    </span>
    <span class="ui-switch__control">
      <span
        class="ui-switch__track"
        aria-hidden="true"
      >
        <span class="ui-switch__knob"></span>
      </span>
      <span
        class="ui-switch__state"
        aria-hidden="true"
        >{{ model ? 'On' : 'Off' }}</span
      >
    </span>
  </button>
</template>

<style scoped>
.ui-switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  width: 100%;
  min-height: 2.75rem;
  padding: 0.5rem 0;
  border: 0;
  background: transparent;
  color: var(--color-ink);
  text-align: start;
  cursor: pointer;
}

.ui-switch__text {
  display: flex;
  flex-direction: column;
}

.ui-switch__label {
  font-weight: 700;
}

.ui-switch__description {
  font-size: 0.9375rem;
}

.ui-switch__control {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: var(--text-label);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

/* The state is also written as "On" or "Off", so colour and position are not the only cue. */
.ui-switch__track {
  position: relative;
  width: 3rem;
  height: 1.75rem;
  border: var(--border);
  border-radius: 999px;
  background: var(--color-paper);
  box-shadow: var(--shadow-control);
}

.ui-switch__knob {
  position: absolute;
  top: 0.1875rem;
  left: 0.1875rem;
  width: 1rem;
  height: 1rem;
  border: var(--border);
  border-radius: 50%;
  background: var(--color-ink);
  transition: transform 80ms ease;
}

.ui-switch--on .ui-switch__track {
  background: var(--color-accent);
}

.ui-switch--on .ui-switch__knob {
  transform: translateX(1.25rem);
}

.ui-switch--still .ui-switch__knob {
  transition: none;
}

.ui-switch__state {
  min-width: 1.75rem;
}

.ui-switch:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
