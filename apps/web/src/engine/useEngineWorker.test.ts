import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ANALYSE_TIMEOUT_MS, GENERATE_TIMEOUT_MS, createEngineClient } from './useEngineWorker';
import type { WorkerLike } from './useEngineWorker';
import type { EngineReply, EngineRequest } from './protocol';

/** A worker that records requests and lets the test send replies. */
class FakeWorker implements WorkerLike {
  onmessage: WorkerLike['onmessage'] = null;
  onerror: WorkerLike['onerror'] = null;
  requests: EngineRequest[] = [];
  isTerminated = false;

  postMessage(request: EngineRequest): void {
    this.requests.push(request);
  }

  terminate(): void {
    this.isTerminated = true;
  }

  reply(reply: EngineReply): void {
    this.onmessage?.({ data: reply } as MessageEvent<EngineReply>);
  }
}

function setUp() {
  const workers: FakeWorker[] = [];
  const client = createEngineClient(() => {
    const worker = new FakeWorker();
    workers.push(worker);
    return worker;
  });
  return { client, workers };
}

const PARAMS = { size: 5, tier: 'easy' } as const;
const UNIQUE = { count: 1, exhausted: true, solution: '0110' };

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('createEngineClient', () => {
  it('spawns the worker lazily and only once', () => {
    const { client, workers } = setUp();
    expect(workers).toHaveLength(0);

    void client.analyse('a').catch(() => undefined);
    void client.analyse('b').catch(() => undefined);

    expect(workers).toHaveLength(1);
  });

  it('sends the operation and arguments', () => {
    const { client, workers } = setUp();

    void client.generate('seed', PARAMS).catch(() => undefined);

    expect(workers[0]?.requests).toEqual([{ id: 1, op: 'generate', args: ['seed', PARAMS] }]);
  });

  it('matches each reply to its request by id, in any order', async () => {
    const { client, workers } = setUp();
    const first = client.analyse('first');
    const second = client.analyse('second');
    const worker = workers[0];

    worker?.reply({ id: 2, ok: true, value: { count: 2, exhausted: true } });
    worker?.reply({ id: 1, ok: true, value: UNIQUE });

    await expect(first).resolves.toEqual(UNIQUE);
    await expect(second).resolves.toEqual({ count: 2, exhausted: true });
  });

  it('ignores a reply with an unknown id', async () => {
    const { client, workers } = setUp();
    const call = client.analyse('code');

    workers[0]?.reply({ id: 99, ok: true, value: UNIQUE });
    workers[0]?.reply({ id: 1, ok: true, value: UNIQUE });

    await expect(call).resolves.toEqual(UNIQUE);
  });

  it('rejects with the engine error code and message', async () => {
    const { client, workers } = setUp();
    const call = client.analyse('bad');

    workers[0]?.reply({ id: 1, ok: false, error: { code: 'BAD_CODE', message: 'nope' } });

    await expect(call).rejects.toMatchObject({ code: 'BAD_CODE', message: 'nope' });
  });

  it('rejects every pending call with CANCELLED and terminates the worker', async () => {
    const { client, workers } = setUp();
    const first = client.generate('seed', PARAMS);
    const second = client.analyse('code');

    client.cancel();

    await expect(first).rejects.toMatchObject({ code: 'CANCELLED' });
    await expect(second).rejects.toMatchObject({ code: 'CANCELLED' });
    expect(workers[0]?.isTerminated).toBe(true);
  });

  it('spawns a new worker for the first call after a cancel', async () => {
    const { client, workers } = setUp();
    void client.analyse('one').catch(() => undefined);
    client.cancel();

    const call = client.analyse('two');
    workers[1]?.reply({ id: 2, ok: true, value: UNIQUE });

    expect(workers).toHaveLength(2);
    await expect(call).resolves.toEqual(UNIQUE);
  });

  it('does nothing on cancel when no call is pending', () => {
    const { client, workers } = setUp();

    client.cancel();

    expect(workers).toHaveLength(0);
  });

  it.each([
    ['generate', GENERATE_TIMEOUT_MS],
    ['analyse', ANALYSE_TIMEOUT_MS],
  ] as const)('times out %s after %i ms', async (op, limitMs) => {
    const { client, workers } = setUp();
    const call = op === 'generate' ? client.generate('seed', PARAMS) : client.analyse('code');
    const outcome = expect(call).rejects.toMatchObject({ code: 'TIMEOUT' });

    vi.advanceTimersByTime(limitMs - 1);
    expect(workers[0]?.isTerminated).toBe(false);
    vi.advanceTimersByTime(1);

    await outcome;
    expect(workers[0]?.isTerminated).toBe(true);
  });

  it('does not time out a call that has been answered', async () => {
    const { client, workers } = setUp();
    const call = client.analyse('code');
    workers[0]?.reply({ id: 1, ok: true, value: UNIQUE });
    await call;

    vi.advanceTimersByTime(ANALYSE_TIMEOUT_MS * 2);

    expect(workers[0]?.isTerminated).toBe(false);
  });

  it('rejects pending calls with WORKER_ERROR when the worker crashes', async () => {
    const { client, workers } = setUp();
    const call = client.analyse('code');

    workers[0]?.onerror?.({ message: 'boom' } as ErrorEvent);

    await expect(call).rejects.toMatchObject({ code: 'WORKER_ERROR', message: 'boom' });
  });

  it('rejects with WORKER_ERROR when no worker can be created', async () => {
    const client = createEngineClient(() => {
      throw new Error('no Worker here');
    });

    await expect(client.analyse('code')).rejects.toMatchObject({ code: 'WORKER_ERROR' });
  });
});
