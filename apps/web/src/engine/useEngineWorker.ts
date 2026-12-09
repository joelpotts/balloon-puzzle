import type { GenerateParams } from '@game/engine';

import type {
  AnalyseValue,
  EngineFailure,
  EngineOp,
  EngineOps,
  EngineReply,
  EngineRequest,
  GenerateValue,
} from './protocol';

/** Longest a generation may run before the worker is stopped. */
export const GENERATE_TIMEOUT_MS = 30_000;
/** Longest an analysis may run before the worker is stopped. */
export const ANALYSE_TIMEOUT_MS = 10_000;

const TIMEOUT_MS: Record<EngineOp, number> = {
  generate: GENERATE_TIMEOUT_MS,
  analyse: ANALYSE_TIMEOUT_MS,
};

/** The part of `Worker` the client uses, so tests can pass a fake. */
export interface WorkerLike {
  postMessage(request: EngineRequest): void;
  terminate(): void;
  onmessage: ((event: MessageEvent<EngineReply>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
}

/**
 * Why a call failed. `code` is `CANCELLED`, `TIMEOUT`, `WORKER_ERROR`, or the code of an engine
 * error such as `BAD_PARAMS` or `GENERATION_FAILED`.
 */
export class EngineWorkerError extends Error implements EngineFailure {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'EngineWorkerError';
    this.code = code;
  }
}

/** Promise-based access to the engine worker (PLAN §6.6). */
export interface EngineClient {
  generate(seed: string, params: GenerateParams): Promise<GenerateValue>;
  analyse(code: string): Promise<AnalyseValue>;
  /** Stops the worker and rejects every pending call with `CANCELLED`. The next call starts a new worker. */
  cancel(): void;
}

interface Pending {
  resolve: (value: EngineOps[EngineOp]['value']) => void;
  reject: (error: EngineWorkerError) => void;
  timer: ReturnType<typeof setTimeout>;
}

/**
 * Builds a client around a worker factory. The worker is spawned on first use and again after
 * every `cancel()` or timeout: `Worker.terminate()` is the only way to stop a synchronous
 * `generate`.
 */
export function createEngineClient(spawn: () => WorkerLike): EngineClient {
  let worker: WorkerLike | null = null;
  let nextId = 1;
  const pending = new Map<number, Pending>();

  /** Terminates the worker and rejects every pending call with the same failure. */
  function stopWorker(code: string, message: string): void {
    worker?.terminate();
    worker = null;
    const calls = [...pending.values()];
    pending.clear();
    for (const call of calls) {
      clearTimeout(call.timer);
      call.reject(new EngineWorkerError(code, message));
    }
  }

  function handleReply(reply: EngineReply): void {
    const call = pending.get(reply.id);
    if (call === undefined) {
      return;
    }
    pending.delete(reply.id);
    clearTimeout(call.timer);
    if (reply.ok) {
      call.resolve(reply.value);
    } else {
      call.reject(new EngineWorkerError(reply.error.code, reply.error.message));
    }
  }

  function getWorker(): WorkerLike {
    if (worker === null) {
      const created = spawn();
      created.onmessage = (event) => {
        handleReply(event.data);
      };
      created.onerror = (event) => {
        stopWorker('WORKER_ERROR', event.message);
      };
      worker = created;
    }
    return worker;
  }

  function call<Op extends EngineOp>(
    op: Op,
    ...args: EngineOps[Op]['args']
  ): Promise<EngineOps[Op]['value']> {
    return new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => {
        stopWorker('TIMEOUT', `The ${op} call took longer than ${TIMEOUT_MS[op]} ms.`);
      }, TIMEOUT_MS[op]);
      pending.set(id, {
        resolve,
        reject,
        timer,
      });
      try {
        // `op` and `args` always match: both come from the same `Op`.
        getWorker().postMessage({ id, op, args } as EngineRequest);
      } catch (error) {
        // No Worker support, or a message that can't be cloned.
        pending.delete(id);
        clearTimeout(timer);
        reject(new EngineWorkerError('WORKER_ERROR', String(error)));
      }
    });
  }

  return {
    generate: (seed, params) => call('generate', seed, params),
    analyse: (code) => call('analyse', code),
    cancel: () => {
      stopWorker('CANCELLED', 'The call was cancelled.');
    },
  };
}

let sharedClient: EngineClient | null = null;

/** The app's one engine client; its worker starts on the first call. */
export function useEngineWorker(): EngineClient {
  sharedClient ??= createEngineClient(
    () =>
      new Worker(new URL('./engine.worker.ts', import.meta.url), {
        type: 'module',
      }),
  );
  return sharedClient;
}
