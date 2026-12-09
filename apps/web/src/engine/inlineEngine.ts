import { handleRequest } from './engineOps';
import { EngineWorkerError } from './useEngineWorker';
import type { EngineClient } from './useEngineWorker';
import type { EngineOp, EngineOps } from './protocol';

/**
 * An engine client that runs the requests on the calling thread, with no Worker. For unit tests
 * of code that talks to the worker (the real worker is covered by the E2E tests).
 */
export function createInlineEngineClient(): EngineClient {
  let nextId = 1;

  function call<Op extends EngineOp>(
    op: Op,
    ...args: EngineOps[Op]['args']
  ): Promise<EngineOps[Op]['value']> {
    const reply = handleRequest({ id: nextId++, op, args } as Parameters<typeof handleRequest>[0]);
    if (reply.ok) {
      return Promise.resolve(reply.value as EngineOps[Op]['value']);
    }
    return Promise.reject(new EngineWorkerError(reply.error.code, reply.error.message));
  }

  return {
    generate: (seed, params) => call('generate', seed, params),
    analyse: (code) => call('analyse', code),
    cancel: () => undefined,
  };
}
