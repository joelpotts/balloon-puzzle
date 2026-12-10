import { dailyParams, dailySeed } from '@game/engine';

import type { GenerateValue } from '../engine/protocol';
import { useEngineWorker } from '../engine/useEngineWorker';
import type { EngineClient } from '../engine/useEngineWorker';

/** Dailies already made in this session (PLAN §7.1), so reopening a day costs nothing. */
const generated = new Map<string, GenerateValue>();
/** Dailies being made right now, so two callers for one date share one worker call. */
const inFlight = new Map<string, Promise<GenerateValue>>();

/**
 * The daily puzzle of a date, made in the engine worker with `generate(dailySeed, dailyParams)`
 * (PLAN §7.2). The result is kept in memory for the session; a failure is not kept, so a retry
 * generates again. Rejects with an `EngineWorkerError`.
 */
export function generateDaily(
  date: string,
  engine: EngineClient = useEngineWorker(),
): Promise<GenerateValue> {
  const known = generated.get(date);
  if (known !== undefined) {
    return Promise.resolve(known);
  }
  const running = inFlight.get(date);
  if (running !== undefined) {
    return running;
  }
  const started = engine.generate(dailySeed(date), dailyParams(date)).then(
    (value) => {
      generated.set(date, value);
      inFlight.delete(date);
      return value;
    },
    (error: unknown) => {
      inFlight.delete(date);
      throw error;
    },
  );
  inFlight.set(date, started);
  return started;
}

/** Forgets every kept daily; for tests. */
export function clearGeneratedDailies(): void {
  generated.clear();
  inFlight.clear();
}
