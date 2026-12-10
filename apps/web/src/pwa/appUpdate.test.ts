import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetAppUpdate, useAppUpdate, watchForWaitingWorker } from './appUpdate';

/** A worker whose state the test can change and announce. */
function fakeWorker(state: ServiceWorkerState, postMessage = vi.fn()): ServiceWorker {
  return Object.assign(new EventTarget(), { state, postMessage }) as unknown as ServiceWorker;
}

function fakeRegistration(waiting: ServiceWorker | null): ServiceWorkerRegistration {
  const target = new EventTarget();
  return Object.assign(target, {
    waiting,
    installing: null,
  }) as unknown as ServiceWorkerRegistration;
}

function installNewWorker(registration: ServiceWorkerRegistration, worker: ServiceWorker): void {
  Object.assign(registration, { installing: worker });
  registration.dispatchEvent(new Event('updatefound'));
  Object.assign(worker, { state: 'installed' });
  worker.dispatchEvent(new Event('statechange'));
}

describe('watchForWaitingWorker', () => {
  beforeEach(() => {
    resetAppUpdate();
  });

  it('flags an update when a new worker finishes installing under an active one', () => {
    const registration = fakeRegistration(null);
    watchForWaitingWorker(registration, () => true);

    installNewWorker(registration, fakeWorker('installing'));

    expect(useAppUpdate().isUpdateReady.value).toBe(true);
  });

  it('flags an update that was already waiting when the page loaded', () => {
    watchForWaitingWorker(fakeRegistration(fakeWorker('installed')), () => true);

    expect(useAppUpdate().isUpdateReady.value).toBe(true);
  });

  it('shows nothing on the first visit, when no worker controls the page yet', () => {
    const registration = fakeRegistration(null);
    watchForWaitingWorker(registration, () => false);

    installNewWorker(registration, fakeWorker('installing'));

    expect(useAppUpdate().isUpdateReady.value).toBe(false);
  });

  it('does not reload by itself, only asks the waiting worker to take over on click', () => {
    const postMessage = vi.fn();
    const worker = fakeWorker('installed', postMessage);
    const registration = fakeRegistration(worker);
    watchForWaitingWorker(registration, () => true);
    const addListener = vi.fn();
    vi.stubGlobal('navigator', { serviceWorker: { addEventListener: addListener } });

    expect(postMessage).not.toHaveBeenCalled();
    useAppUpdate().reloadForUpdate();

    expect(postMessage).toHaveBeenCalledWith('SKIP_WAITING');
    expect(addListener).toHaveBeenCalledWith('controllerchange', expect.any(Function), {
      once: true,
    });
    vi.unstubAllGlobals();
  });
});
