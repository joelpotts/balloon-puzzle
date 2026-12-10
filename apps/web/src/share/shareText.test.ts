import { afterEach, describe, expect, it, vi } from 'vitest';

import { shareText } from './shareText';

const TEXT = 'Balloons #42 · Thu 10 Dec 2026';
const URL = 'https://example.org/#/p/AQUFEBEAGACANCFCNDIt';

interface FakeNavigatorOptions {
  share?: ReturnType<typeof vi.fn>;
  canShare?: ReturnType<typeof vi.fn>;
  writeText?: ReturnType<typeof vi.fn>;
}

/** Replaces `navigator` with a fake that has only the parts the test passes in. */
function stubNavigator(options: FakeNavigatorOptions): void {
  const fake: Record<string, unknown> = {};
  if (options.share !== undefined) {
    fake.share = options.share;
  }
  if (options.canShare !== undefined) {
    fake.canShare = options.canShare;
  }
  if (options.writeText !== undefined) {
    fake.clipboard = { writeText: options.writeText };
  }
  vi.stubGlobal('navigator', fake);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('shareText', () => {
  it('uses the system share sheet when it can take the text', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubNavigator({ share, canShare: vi.fn().mockReturnValue(true), writeText });

    const outcome = await shareText(TEXT, URL);

    expect(outcome).toBe('shared');
    expect(share).toHaveBeenCalledWith({ text: TEXT, url: URL });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('leaves the url out of the share sheet call when there is none', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubNavigator({ share, canShare: vi.fn().mockReturnValue(true) });

    await shareText(TEXT);

    expect(share).toHaveBeenCalledWith({ text: TEXT });
  });

  it('copies to the clipboard when the share sheet cannot take the text', async () => {
    const share = vi.fn();
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubNavigator({ share, canShare: vi.fn().mockReturnValue(false), writeText });

    const outcome = await shareText(TEXT, URL);

    expect(outcome).toBe('copied');
    expect(share).not.toHaveBeenCalled();
    expect(writeText).toHaveBeenCalledWith(TEXT);
  });

  it('copies when there is no canShare, because the share sheet is only used when it says yes', async () => {
    const share = vi.fn();
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubNavigator({ share, writeText });

    expect(await shareText(TEXT)).toBe('copied');
    expect(share).not.toHaveBeenCalled();
  });

  it('copies when the share sheet fails for a reason other than the player closing it', async () => {
    const share = vi.fn().mockRejectedValue(new TypeError('not allowed'));
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubNavigator({ share, canShare: vi.fn().mockReturnValue(true), writeText });

    expect(await shareText(TEXT)).toBe('copied');
    expect(writeText).toHaveBeenCalledWith(TEXT);
  });

  it('reports cancelled, and copies nothing, when the player closes the share sheet', async () => {
    const abort = new Error('Share canceled');
    abort.name = 'AbortError';
    const share = vi.fn().mockRejectedValue(abort);
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubNavigator({ share, canShare: vi.fn().mockReturnValue(true), writeText });

    expect(await shareText(TEXT)).toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('reports manual when the clipboard refuses the write', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    stubNavigator({ writeText });

    expect(await shareText(TEXT)).toBe('manual');
  });

  it('reports manual when there is neither a share sheet nor a clipboard', async () => {
    stubNavigator({});

    expect(await shareText(TEXT)).toBe('manual');
  });
});
