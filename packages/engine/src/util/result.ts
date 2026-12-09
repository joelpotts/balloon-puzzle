import type { EngineError, Result } from '../types.js';

/** Wraps a value in a successful `Result`. */
export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

/** Builds a failed `Result`; `path` is left out when not given. */
export function fail<T = never>(code: string, message: string, path?: string): Result<T> {
  const error: EngineError = path === undefined ? { code, message } : { code, message, path };
  return { ok: false, error };
}
