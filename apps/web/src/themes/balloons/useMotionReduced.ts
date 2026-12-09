import { computed, onScopeDispose, ref } from 'vue';
import type { ComputedRef } from 'vue';

import { useSettingsStore } from '../../stores/settingsStore';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Whether animations should be replaced by a short fade: the setting is "on", or it is
 * "system" and the operating system asks for reduced motion.
 */
export function useMotionReduced(): ComputedRef<boolean> {
  const { settings } = useSettingsStore();
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  const systemPrefersReduced = ref(query.matches);

  function handleQueryChange(event: MediaQueryListEvent): void {
    systemPrefersReduced.value = event.matches;
  }

  query.addEventListener('change', handleQueryChange);
  onScopeDispose(() => query.removeEventListener('change', handleQueryChange));

  return computed(
    () =>
      settings.reducedMotion === 'on' ||
      (settings.reducedMotion === 'system' && systemPrefersReduced.value),
  );
}
