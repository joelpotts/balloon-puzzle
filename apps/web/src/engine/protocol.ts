import type { GenerateParams, Grade } from '@game/engine';

/** What `generate` returns: the share code, the solution as a '0'/'1' string ('1' = kept) and its grade. */
export interface GenerateValue {
  code: string;
  solution: string;
  grade: Grade;
}

/**
 * What `analyse` returns. `solution` and `grade` are present only when the puzzle is unique
 * (`count === 1` and `exhausted`).
 */
export interface AnalyseValue {
  count: number;
  exhausted: boolean;
  solution?: string;
  grade?: Grade;
}

/** Every operation the worker offers: its arguments and its result (PLAN §6.6). */
export interface EngineOps {
  generate: { args: [seed: string, params: GenerateParams]; value: GenerateValue };
  analyse: { args: [code: string]; value: AnalyseValue };
}

export type EngineOp = keyof EngineOps;

/** A request from the main thread. `id` pairs it with its reply. */
export type EngineRequest = {
  [Op in EngineOp]: { id: number; op: Op; args: EngineOps[Op]['args'] };
}[EngineOp];

/** The failure half of a reply; also what rejected promises carry. */
export interface EngineFailure {
  code: string;
  message: string;
}

/** The worker's answer to one request. Plain JSON, so it survives `postMessage` unchanged. */
export type EngineReply =
  | { id: number; ok: true; value: EngineOps[EngineOp]['value'] }
  | { id: number; ok: false; error: EngineFailure };
