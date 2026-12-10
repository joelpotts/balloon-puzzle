import { createPinia, setActivePinia } from 'pinia';
import { vi } from 'vitest';

/** Gives `useMotionReduced` a fresh settings store and a fixed system preference. */
export function setUpMotion(systemPrefersReduced = false): void {
  localStorage.clear();
  setActivePinia(createPinia());
  vi.stubGlobal('matchMedia', () => ({
    matches: systemPrefersReduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}
