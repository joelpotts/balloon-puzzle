<template>
  <svg
    class="balloon-logo"
    viewBox="0 0 28 34"
    aria-hidden="true"
    focusable="false"
  >
    <path
      class="balloon-logo__body"
      d="M14 2C7.4 2 3 7 3 12.5 3 18.5 8.5 23 14 23s11-4.5 11-10.5C25 7 20.6 2 14 2Z"
    />
    <path
      class="balloon-logo__knot"
      d="M11.5 23h5L14 26.5z"
    />
    <path
      class="balloon-logo__string"
      d="M14 26.5c-2.5 2 2.5 3.5 0 6"
    />
    <ellipse
      class="balloon-logo__shine"
      cx="9.5"
      cy="9"
      rx="2.6"
      ry="1.6"
      transform="rotate(-35 9.5 9)"
    />
  </svg>
</template>

<style scoped>
/* The size comes from the parent (`.top-bar__logo`); the logo only draws. */
.balloon-logo {
  display: block;
}

.balloon-logo__body {
  fill: var(--color-accent);
  stroke: var(--color-ink);
  stroke-width: 2.25;
}

.balloon-logo__knot {
  fill: var(--color-ink);
}

.balloon-logo__string {
  fill: none;
  stroke: var(--color-ink);
  stroke-width: 1.75;
  stroke-linecap: round;
}

.balloon-logo__shine {
  fill: var(--color-paper);
}
</style>
