<script setup lang="ts">
/** The Tilepaint page, as written in PLAN §13.3. A plain link: nothing loads from it. */
const ORIGINAL_URL = 'https://www.nikoli.co.jp/en/puzzles/tilepaint/';

const licensesUrl = `${import.meta.env.BASE_URL}licenses.txt`;
</script>

<template>
  <section
    class="credits"
    aria-labelledby="credits-title"
  >
    <h2 id="credits-title">Credits</h2>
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
    </p>
    <h3>Third-party licenses</h3>
    <p>
      Sounds are made in your browser as you play, so there are no third-party sound files to
      license.
    </p>
    <p>
      <a
        :href="licensesUrl"
        target="_blank"
        rel="noopener noreferrer"
        >Open-source licenses of the libraries this app is built with</a
      >
    </p>
  </section>
</template>

<style scoped>
h2,
h3 {
  margin-top: 0;
}
</style>
