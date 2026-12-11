import { watchEffect } from 'vue';

import { useSettingsStore } from '../stores/settingsStore';

/** The attribute `global.css` reads to decide whether the page's CSS animations may run. */
export const MOTION_ATTRIBUTE = 'data-motion';

/**
 * Mirrors the Reduce motion setting onto the root element, so CSS animations and transitions that
 * no component controls (spinners, the generating bar) follow the setting as well as the
 * operating system. "on" is `reduced`, "off" is `full`, and "system" leaves the media query alone.
 */
export function useMotionAttribute(root: HTMLElement = document.documentElement): void {
  const { settings } = useSettingsStore();

  watchEffect(() => {
    const value = { on: 'reduced', off: 'full', system: 'system' }[settings.reducedMotion];
    root.setAttribute(MOTION_ATTRIBUTE, value);
  });
}
