import { decodeCode } from '@game/engine';

/** What the player typed, as a share code or a reason it cannot be one. */
export type ImportResult = { ok: true; code: string } | { ok: false; message: string };

const HASH_URL_PATTERN = /#\/p\/([A-Za-z0-9_-]+)/;
const BARE_CODE_PATTERN = /^[A-Za-z0-9_-]+$/;

/**
 * Pulls a share code out of a bare code, a `…/#/p/<code>` link or a full URL, and checks that
 * the engine can decode it.
 */
export function parseImportCode(text: string): ImportResult {
  const trimmed = text.trim();
  const bare = BARE_CODE_PATTERN.test(trimmed) ? trimmed : null;
  const code = HASH_URL_PATTERN.exec(trimmed)?.[1] ?? bare;
  if (code === null || !decodeCode(code).ok) {
    return { ok: false, message: "That isn't a valid puzzle code or link." };
  }
  return { ok: true, code };
}
