import { onMounted, onScopeDispose, ref } from 'vue';
import type { Ref } from 'vue';

/**
 * The height from the top of `target` to the bottom of the screen, in px, minus the bottom
 * padding of the target's parent (which keeps clear of the home indicator). `null` until the
 * first measurement. The play screen sizes itself with it, so that its controls sit at the
 * bottom of the screen whatever the browser chrome and the top bar take.
 */
export function useRemainingHeight(target: Readonly<Ref<HTMLElement | null>>): Ref<number | null> {
  const heightPx = ref<number | null>(null);
  let observer: ResizeObserver | undefined;

  function measure(): void {
    const element = target.value;
    if (element === null) {
      return;
    }
    const top = element.getBoundingClientRect().top + window.scrollY;
    const parent = element.parentElement;
    const parentPaddingPx =
      parent === null ? 0 : parseFloat(getComputedStyle(parent).paddingBottom);
    const next = Math.max(0, Math.round(window.innerHeight - top - (parentPaddingPx || 0)));
    if (next !== heightPx.value) {
      heightPx.value = next;
    }
  }

  onMounted(() => {
    measure();
    window.addEventListener('resize', measure);
    // The update banner and wrapping text above the page change `top` without a window resize.
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure);
      observer.observe(document.body);
    }
  });

  onScopeDispose(() => {
    window.removeEventListener('resize', measure);
    observer?.disconnect();
  });

  return heightPx;
}
