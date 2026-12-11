<script setup lang="ts">
interface Props {
  /** The small uppercase line above the title: "Daily #4", "Puzzle" or the desktop meta line. */
  label: string;
  /** The page's `h1`. */
  title: string;
  /** What a screen reader says for the label, when the written one reads badly ("Medium+"). */
  spokenLabel?: string | undefined;
  /** `large` is the desktop right-column heading. */
  size?: 'default' | 'large';
}

const { size = 'default', spokenLabel = undefined } = defineProps<Props>();
</script>

<template>
  <div :class="['play-title', `play-title--${size}`]">
    <p class="play-title__label">
      <template v-if="spokenLabel !== undefined">
        <span aria-hidden="true">{{ label }}</span>
        <span class="visually-hidden">{{ spokenLabel }}</span>
      </template>
      <template v-else>{{ label }}</template>
    </p>
    <h1 class="play-title__heading">{{ title }}</h1>
  </div>
</template>

<style scoped>
.play-title__label {
  margin: 0;
  font-size: var(--text-label);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.play-title__heading {
  margin: 0.125rem 0 0;
  font-size: 1.875rem;
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.02em;
}

.play-title--large .play-title__label {
  font-size: 0.875rem;
}

.play-title--large .play-title__heading {
  margin-top: 0.25rem;
  font-size: 2.75rem;
  letter-spacing: -0.03em;
}
</style>
