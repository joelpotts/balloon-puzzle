/** Throws if called; used to make switches over unions exhaustive. */
export function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${String(value)}`);
}
