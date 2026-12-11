<template>
  <svg
    class="streak-balloon"
    width="52"
    height="64"
    viewBox="0 0 28 34"
    aria-hidden="true"
    focusable="false"
  >
    <path
      class="streak-balloon__body"
      d="M14 2C7.4 2 3 7 3 12.5 3 18.5 8.5 23 14 23s11-4.5 11-10.5C25 7 20.6 2 14 2Z"
    />
    <path
      class="streak-balloon__knot"
      d="M11.5 23h5L14 26.5z"
    />
    <path
      class="streak-balloon__string"
      d="M14 26.5c-2.5 2 2.5 3.5 0 6"
    />
  </svg>
</template>

<style scoped>
.streak-balloon {
  display: block;
  flex: none;
}

.streak-balloon__body {
  fill: var(--color-paper);
  stroke: var(--color-ink);
  stroke-width: 1.6;
}

.streak-balloon__knot {
  fill: var(--color-ink);
}

.streak-balloon__string {
  fill: none;
  stroke: var(--color-ink);
  stroke-width: 1.3;
  stroke-linecap: round;
}
</style>
