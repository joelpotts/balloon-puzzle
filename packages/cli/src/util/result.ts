import type { Result } from '@game/engine';

/** A successful `Result`. */
export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

/** A failed `Result`. */
export function fail<T>(code: string, message: string): Result<T> {
  return { ok: false, error: { code, message } };
}
