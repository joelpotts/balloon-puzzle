<template>
  <svg
    class="creating-balloons"
    width="132"
    height="78"
    viewBox="0 0 132 78"
    aria-hidden="true"
    focusable="false"
  >
    <g class="creating-balloons__item creating-balloons__item--left">
      <path
        class="creating-balloons__body creating-balloons__body--accent"
        d="M26 6c-10 0-17 7.4-17 16 0 9.5 8.5 17 17 17s17-7.5 17-17C43 13.4 36 6 26 6Z"
      />
      <path
        class="creating-balloons__knot"
        d="M23 39h6l-3 4z"
      />
      <path
        class="creating-balloons__string"
        d="M26 43c-3 5 3 9 0 16"
      />
    </g>
    <g class="creating-balloons__item creating-balloons__item--middle">
      <path
        class="creating-balloons__body creating-balloons__body--highlight"
        d="M66 18c-8 0-13.5 6-13.5 13 0 7.6 6.8 13.5 13.5 13.5S79.5 38.6 79.5 31c0-7-5.5-13-13.5-13Z"
      />
      <path
        class="creating-balloons__knot"
        d="M63.5 44.5h5L66 48z"
      />
      <path
        class="creating-balloons__string"
        d="M66 48c-2.5 4 2.5 7 0 13"
      />
    </g>
    <g class="creating-balloons__item creating-balloons__item--right">
      <path
        class="creating-balloons__body creating-balloons__body--accent"
        d="M106 2c-9 0-15.5 6.6-15.5 14.5 0 8.6 7.8 15.5 15.5 15.5s15.5-6.9 15.5-15.5C121.5 8.6 115 2 106 2Z"
      />
      <path
        class="creating-balloons__knot"
        d="M103 32h6l-3 4z"
      />
      <path
        class="creating-balloons__string"
        d="M106 36c-3 5 3 9 0 16"
      />
    </g>
  </svg>
</template>

<style scoped>
.creating-balloons {
  display: block;
  flex: none;
}

.creating-balloons__body {
  stroke: var(--color-ink);
  stroke-width: 2.5;
}

.creating-balloons__body--accent {
  fill: var(--color-accent);
}

.creating-balloons__body--highlight {
  fill: var(--color-highlight);
}

.creating-balloons__knot {
  fill: var(--color-ink);
}

.creating-balloons__string {
  fill: none;
  stroke: var(--color-ink);
  stroke-width: 2;
  stroke-linecap: round;
}

/* The balloons bob gently, each out of step with the others. */
.creating-balloons__item {
  animation: bob 1.6s ease-in-out infinite;
}

.creating-balloons__item--middle {
  animation-delay: -0.5s;
}

.creating-balloons__item--right {
  animation-delay: -1s;
}

@keyframes bob {
  50% {
    transform: translateY(-3px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .creating-balloons__item {
    animation: none;
  }
}
</style>
