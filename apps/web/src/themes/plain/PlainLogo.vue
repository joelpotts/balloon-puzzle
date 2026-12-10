<template>
  <svg
    class="plain-logo"
    viewBox="0 0 28 34"
    aria-hidden="true"
    focusable="false"
  >
    <rect
      class="plain-logo__body"
      x="3"
      y="5"
      width="22"
      height="24"
      rx="4"
    />
  </svg>
</template>

<style scoped>
/* The size comes from the parent (`.top-bar__logo`); the logo only draws. */
.plain-logo {
  display: block;
}

.plain-logo__body {
  fill: var(--color-accent);
  stroke: var(--color-ink);
  stroke-width: 2.25;
}
</style>
