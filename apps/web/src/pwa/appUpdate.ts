import { readonly, ref } from 'vue';
import type { Ref } from 'vue';

/** The message the page sends a waiting worker to make it take over (see `src/sw/sw.js`). */
const SKIP_WAITING_MESSAGE = 'SKIP_WAITING';

/** True while a new version of the app is installed and waiting for the player to reload. */
const isUpdateReady = ref(false);

/** The worker that is waiting, kept so that "Reload" can tell it to take over. */
let waitingWorker: ServiceWorker | null = null;

/** What `useAppUpdate()` returns. */
export interface UseAppUpdate {
  /** True when a new version is waiting. Read-only. */
  isUpdateReady: Readonly<Ref<boolean>>;
  /** Activates the waiting version and reloads the page once it has taken over. */
  reloadForUpdate: () => void;
}

function markUpdateReady(worker: ServiceWorker): void {
  waitingWorker = worker;
  isUpdateReady.value = true;
}

/**
 * Calls `markUpdateReady` when a new worker finishes installing while an older one still controls
 * the page. On the very first visit there is no controller and nothing to update.
 */
export function watchForWaitingWorker(
  registration: ServiceWorkerRegistration,
  hasController: () => boolean,
): void {
  if (registration.waiting && hasController()) {
    markUpdateReady(registration.waiting);
  }
  registration.addEventListener('updatefound', () => {
    const installing = registration.installing;
    installing?.addEventListener('statechange', () => {
      if (installing.state === 'installed' && hasController()) {
        markUpdateReady(installing);
      }
    });
  });
}

/**
 * Lets the waiting worker take over, then reloads once. The reload only ever follows the
 * player's click, so a game in progress is never reloaded by itself.
 */
function reloadForUpdate(): void {
  if (waitingWorker === null) {
    return;
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {
    once: true,
  });
  waitingWorker.postMessage(SKIP_WAITING_MESSAGE);
}

/** Registers `sw.js` (production builds only) and starts watching for new versions. */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
    return;
  }
  // OPEN-QUESTION Q10: host and domain are undecided; the worker is registered under Vite's `base`.
  const workerUrl = `${import.meta.env.BASE_URL}sw.js`;
  navigator.serviceWorker
    .register(workerUrl, { scope: import.meta.env.BASE_URL })
    .then((registration) => {
      watchForWaitingWorker(registration, () => navigator.serviceWorker.controller !== null);
      // A tab left open for days still finds out about a new version when it is shown again.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          void registration.update();
        }
      });
    })
    .catch((error: unknown) => {
      console.warn('Service worker registration failed; the app works online only.', error);
    });
}

/** Test helper: forgets any waiting worker. */
export function resetAppUpdate(): void {
  waitingWorker = null;
  isUpdateReady.value = false;
}

/** Whether a new version is waiting, and the action that installs it. */
export function useAppUpdate(): UseAppUpdate {
  return { isUpdateReady: readonly(isUpdateReady), reloadForUpdate };
}
