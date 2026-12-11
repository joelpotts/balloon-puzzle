<script setup lang="ts">
import { nextTick, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';

import AboutSection from '../components/help/AboutSection.vue';
import CreditsSection from '../components/help/CreditsSection.vue';
import KeyboardSection from '../components/help/KeyboardSection.vue';
import RulesSection from '../components/help/RulesSection.vue';
import TutorialBoard from '../components/help/TutorialBoard.vue';
import UiChip from '../components/ui/UiChip.vue';
import { useMotionReduced } from '../composables/useMotionReduced';
import { jumpToSection, sectionFromHash } from '../help/jumpToSection';
import type { HelpSectionId } from '../help/jumpToSection';

interface PageLink {
  id: HelpSectionId;
  label: string;
}

const PAGE_LINKS: PageLink[] = [
  { id: 'tutorial', label: 'Tutorial' },
  { id: 'rules', label: 'Rules' },
  { id: 'keys', label: 'Keyboard' },
  { id: 'credits', label: 'Credits' },
  { id: 'about', label: 'About' },
];

const route = useRoute();
const isMotionReduced = useMotionReduced();

function handleJump(id: HelpSectionId): void {
  jumpToSection(id, isMotionReduced.value);
}

/** `#/help#tutorial` (a link from another page) lands on that section, with no animation. */
async function jumpToHashSection(): Promise<void> {
  const id = sectionFromHash(route.hash);
  if (id !== null) {
    await nextTick();
    jumpToSection(id, true);
  }
}

onMounted(jumpToHashSection);
watch(() => route.hash, jumpToHashSection);
</script>

<template>
  <section class="help-view">
    <h1>How to play</h1>
    <nav
      class="page-nav"
      aria-label="On this page"
    >
      <UiChip
        v-for="link in PAGE_LINKS"
        :key="link.id"
      >
        <a
          class="chip-link"
          :href="`#${link.id}`"
          @click.prevent="handleJump(link.id)"
        >
          {{ link.label }}
        </a>
      </UiChip>
    </nav>
    <TutorialBoard />
    <RulesSection />
    <KeyboardSection />
    <CreditsSection />
    <AboutSection />
  </section>
</template>

<style scoped>
.help-view {
  display: grid;
  /* minmax(0, …) lets a wide child shrink instead of widening the page (WCAG 1.4.10 reflow). */
  grid-template-columns: minmax(0, 1fr);
  gap: 1.75rem;
}

h1 {
  margin: 0;
  font-size: var(--text-page-title);
  line-height: 1.1;
  letter-spacing: -0.03em;
}

.page-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: -1rem;
}

/* The link fills the chip, so the whole pill is the 36 px target. */
.page-nav :deep(.ui-chip) {
  padding: 0;
}

.chip-link {
  display: inline-flex;
  align-items: center;
  min-height: 2.25rem;
  padding: 0 0.75rem;
  color: inherit;
  font-size: 0.875rem;
  font-weight: 700;
  text-decoration: none;
}
</style>
