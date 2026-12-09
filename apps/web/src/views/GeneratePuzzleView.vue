<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import type { GenerateParams, Tier } from '@game/engine';

import GeneratingOverlay from '../components/GeneratingOverlay.vue';
import { useEngineWorker } from '../engine/useEngineWorker';

/** A request that takes longer than this shows the "Creating puzzle…" overlay. */
const OVERLAY_DELAY_MS = 150;

const TIERS: readonly string[] = ['easy', 'medium', 'hard', 'expert'];
const DEFAULT_SIZE = 6;

const route = useRoute();
const router = useRouter();
const engine = useEngineWorker();

const isOverlayVisible = ref(false);
const failureMessage = ref<string | null>(null);
let isGenerating = false;
let overlayTimer: ReturnType<typeof setTimeout> | null = null;

/** The first value of a query parameter, or `undefined`. */
function queryText(name: string): string | undefined {
  const value = route.query[name];
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === 'string' ? first : undefined;
}

function readParams(): GenerateParams {
  const tier = queryText('tier') ?? 'medium';
  return {
    size: Number(queryText('size') ?? DEFAULT_SIZE),
    // An unknown tier is passed on as is: the engine answers BAD_PARAMS.
    tier: (TIERS.includes(tier) ? tier : 'medium') as Tier,
  };
}

function stopOverlayTimer(): void {
  if (overlayTimer !== null) {
    clearTimeout(overlayTimer);
    overlayTimer = null;
  }
  isOverlayVisible.value = false;
}

async function generateAndOpen(): Promise<void> {
  const seed = queryText('seed') ?? `new-${Date.now()}`;
  isGenerating = true;
  overlayTimer = setTimeout(() => {
    isOverlayVisible.value = true;
  }, OVERLAY_DELAY_MS);
  try {
    const { code } = await engine.generate(seed, readParams());
    isGenerating = false;
    stopOverlayTimer();
    await router.replace(`/p/${code}`);
  } catch (error) {
    isGenerating = false;
    stopOverlayTimer();
    const failure = error as { code?: string; message?: string };
    if (failure.code !== 'CANCELLED') {
      failureMessage.value = failure.message ?? 'Could not create a puzzle.';
    }
  }
}

function handleCancel(): void {
  engine.cancel();
  void router.push('/');
}

onMounted(() => {
  void generateAndOpen();
});

// Leaving by any other route (a header link, the back button) also stops the work.
onBeforeUnmount(() => {
  if (isGenerating) {
    engine.cancel();
  }
  stopOverlayTimer();
});
</script>

<template>
  <section>
    <h1>New puzzle</h1>
    <template v-if="failureMessage !== null">
      <p role="alert">{{ failureMessage }}</p>
      <RouterLink to="/">Back to home</RouterLink>
    </template>
    <GeneratingOverlay
      v-if="isOverlayVisible"
      @cancel="handleCancel"
    />
  </section>
</template>
