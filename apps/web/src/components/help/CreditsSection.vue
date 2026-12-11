<script setup lang="ts">
/** The Tilepaint page, as written in PLAN §13.3. A plain link: nothing loads from it. */
const ORIGINAL_URL = 'https://www.nikoli.co.jp/en/puzzles/tilepaint/';
/** Puzzled Pint, whose December 2026 puzzle also inspired Balloons (PLAN §13.3). */
const PUZZLED_PINT_URL = 'https://puzzledpint.org/';

const licensesUrl = `${import.meta.env.BASE_URL}licenses.txt`;
</script>

<template>
  <section
    id="credits"
    class="credits"
    aria-labelledby="credits-title"
  >
    <h2
      id="credits-title"
      tabindex="-1"
    >
      Credits
    </h2>
    <p class="credit-text">
      Balloons is based on <strong>Tilepaint</strong>, a logic puzzle published by Nikoli Co., Ltd.,
      with original puzzles and presentation. Learn the original:
      <a
        :href="ORIGINAL_URL"
        target="_blank"
        rel="noopener noreferrer"
        >{{ ORIGINAL_URL }}</a>.
      <br />
      Balloons is not affiliated with or endorsed by Nikoli.
      <br />
      Balloons was also inspired by a December 2026 puzzle from <strong>Puzzled Pint</strong>:
      <a
        :href="PUZZLED_PINT_URL"
        target="_blank"
        rel="noopener noreferrer"
        >{{ PUZZLED_PINT_URL }}</a>.
    </p>
    <p>
      Sounds are made in your browser as you play, so there are no third-party sound files to
      license.
    </p>
    <a
      class="licenses-link"
      :href="licensesUrl"
      target="_blank"
      rel="noopener noreferrer"
      >Open-source licences</a
    >
  </section>
</template>

<style scoped>
.credits {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  scroll-margin-top: 1rem;
}

h2 {
  margin: 0;
  font-size: var(--text-section);
}

p {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

a {
  color: var(--color-ink);
  font-weight: 700;
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-underline-offset: 3px;
}

.licenses-link {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  font-size: 0.9375rem;
}
</style>
