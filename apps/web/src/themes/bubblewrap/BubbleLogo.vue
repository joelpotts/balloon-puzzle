<template>
  <svg
    class="bubble-logo"
    viewBox="0 0 28 34"
    aria-hidden="true"
    focusable="false"
  >
    <rect
      class="bubble-logo__body"
      x="3"
      y="5"
      width="22"
      height="24"
      rx="8"
    />
    <circle
      class="bubble-logo__dot"
      cx="10"
      cy="12"
      r="2.5"
    />
    <circle
      class="bubble-logo__dot"
      cx="18"
      cy="21"
      r="2.5"
    />
  </svg>
</template>

<style scoped>
/* The size comes from the parent (`.top-bar__logo`); the logo only draws. */
.bubble-logo {
  display: block;
}

.bubble-logo__body {
  fill: var(--color-accent);
  stroke: var(--color-ink);
  stroke-width: 2.25;
}

.bubble-logo__dot {
  fill: var(--color-paper);
}
</style>
