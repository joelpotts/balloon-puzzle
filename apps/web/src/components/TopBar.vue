<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import { useMotionReduced } from '../composables/useMotionReduced';
import { useTheme } from '../composables/useTheme';
import { HOME_ROUTE_NAME, TOP_BAR_LINKS } from './topBarLinks';

const route = useRoute();
const { theme, strings } = useTheme();
const isReduced = useMotionReduced();

const logo = computed(() => theme.value.logo);

/** Only the named route is current, so the archive and shared-puzzle pages light up nothing. */
function isCurrent(routeName: string): boolean {
  return route.name === routeName;
}
</script>

<template>
  <header class="top-bar">
    <RouterLink
      :to="{ name: HOME_ROUTE_NAME }"
      class="top-bar__home"
      :aria-label="`${strings.appTitle}, today's daily`"
    >
      <component
        :is="logo"
        class="top-bar__logo"
      />
      <span class="top-bar__title">
        <span class="top-bar__name">{{ strings.appTitle }}</span>
        <span
          :class="['top-bar__rule', { 'top-bar__rule--on': isCurrent(HOME_ROUTE_NAME) }]"
          aria-hidden="true"
        />
      </span>
    </RouterLink>
    <nav aria-label="Main">
      <ul class="top-bar__links">
        <li
          v-for="link in TOP_BAR_LINKS"
          :key="link.routeName"
          :class="{ 'top-bar__item--desktop-only': link.desktopOnly }"
        >
          <RouterLink
            :to="{ name: link.routeName }"
            :aria-label="link.label"
            :class="[
              'top-bar__link',
              {
                'top-bar__link--current': isCurrent(link.routeName),
                'top-bar__link--still': isReduced,
              },
            ]"
          >
            <svg
              v-if="link.iconPaths.length > 0"
              class="top-bar__icon"
              viewBox="0 0 24 24"
              aria-hidden="true"
              focusable="false"
            >
              <path
                v-for="path in link.iconPaths"
                :key="path"
                :d="path"
              />
            </svg>
            <span class="top-bar__label">{{ link.label }}</span>
          </RouterLink>
        </li>
      </ul>
    </nav>
  </header>
</template>

<style scoped>
.top-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  min-height: 4rem;
  padding: 0.625rem 0;
}

.top-bar__home {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2.75rem;
  color: var(--color-ink);
  text-decoration: none;
}

.top-bar__logo {
  flex: none;
  width: 1.75rem;
  height: 2.125rem;
}

.top-bar__title {
  display: flex;
  flex-direction: column;
  gap: 0.1875rem;
}

/* 22 px (the section size) so the title and four icons share one row at 360 px wide. */
.top-bar__name {
  font-size: var(--text-section);
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1;
}

/* The current-page mark under the title. Phone only: on desktop the highlighted link is the mark. */
.top-bar__rule {
  height: 4px;
  width: 0;
  border-radius: 2px;
}

.top-bar__rule--on {
  width: 100%;
  background: var(--color-ink);
}

.top-bar__links {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.top-bar__link {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  border: var(--border);
  border-radius: var(--radius-control);
  background: var(--color-paper);
  box-shadow: var(--shadow-control);
  color: var(--color-ink);
  font-weight: 700;
  text-decoration: none;
  transition:
    transform 80ms ease,
    box-shadow 80ms ease;
}

/* Hover lifts the control by 1 px; pressing moves it into its shadow. The current page stays pressed. */
.top-bar__link:hover:not(.top-bar__link--current):not(.top-bar__link--still) {
  transform: translate(-1px, -1px);
  box-shadow: var(--shadow-control-hover);
}

.top-bar__link:active:not(.top-bar__link--still) {
  transform: translate(3px, 3px);
  box-shadow: none;
}

.top-bar__link--current {
  background: var(--color-highlight);
  box-shadow: none;
  transform: translate(3px, 3px);
}

/* Reduced motion (system or app setting): no movement or transition; pressing still removes the shadow. */
.top-bar__link--still {
  transition: none;
}

.top-bar__link--still:active {
  box-shadow: none;
}

.top-bar__icon {
  width: 1.375rem;
  height: 1.375rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.25;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* Phone: icon links only. The label stays in the accessible name through aria-label. */
.top-bar__label {
  display: none;
}

.top-bar__item--desktop-only {
  display: none;
}

@media (min-width: 48rem) {
  .top-bar__logo {
    width: 2rem;
    height: 2.375rem;
  }

  .top-bar__name {
    font-size: 1.75rem;
  }

  .top-bar__rule {
    display: none;
  }

  .top-bar__link {
    width: auto;
    padding: 0 1rem;
  }

  .top-bar__item--desktop-only {
    display: list-item;
  }

  .top-bar__icon {
    display: none;
  }

  .top-bar__label {
    display: inline;
    font-size: 1rem;
  }
}
</style>
