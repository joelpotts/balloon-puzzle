/**
 * How a share ended (PLAN §6.10):
 * - `shared`: the system share sheet took the text
 * - `copied`: the text is on the clipboard
 * - `cancelled`: the player closed the system share sheet; nothing was copied
 * - `manual`: neither worked, so the caller shows the text for the player to copy by hand
 */
export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'manual';

/** What one native share attempt gave. `unavailable` means fall through to the clipboard. */
type NativeShareResult = 'shared' | 'cancelled' | 'unavailable';

const ABORT_ERROR_NAME = 'AbortError';

function currentNavigator(): Navigator | undefined {
  const nav: Navigator | undefined = globalThis.navigator;
  return nav;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === ABORT_ERROR_NAME;
}

/** Tries the system share sheet. Only offered when `canShare` says it can take this text. */
async function tryNativeShare(text: string, url: string | undefined): Promise<NativeShareResult> {
  const nav = currentNavigator();
  if (nav === undefined || typeof nav.share !== 'function') {
    return 'unavailable';
  }
  if (nav.canShare?.({ text }) !== true) {
    return 'unavailable';
  }
  try {
    await nav.share(url === undefined ? { text } : { text, url });
    return 'shared';
  } catch (error: unknown) {
    // Closing the share sheet is a choice, not a failure: don't fall back to copying.
    return isAbortError(error) ? 'cancelled' : 'unavailable';
  }
}

/** Writes to the clipboard; `false` when it is missing or refuses (e.g. no permission). */
async function tryCopy(text: string): Promise<boolean> {
  const nav = currentNavigator();
  if (nav?.clipboard === undefined) {
    return false;
  }
  try {
    await nav.clipboard.writeText(text);
    return true;
  } catch {
    // Expected when the browser refuses clipboard access. The caller shows the text instead.
    return false;
  }
}

/**
 * Shares `text` (and an optional `url`): the system share sheet when it can take the text,
 * otherwise the clipboard, otherwise `manual`, which means the caller must show the text.
 */
export async function shareText(text: string, url?: string): Promise<ShareOutcome> {
  const native = await tryNativeShare(text, url);
  if (native !== 'unavailable') {
    return native;
  }
  return (await tryCopy(text)) ? 'copied' : 'manual';
}
