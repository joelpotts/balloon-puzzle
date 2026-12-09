import { describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import { useAnnouncer } from './useAnnouncer';

describe('useAnnouncer', () => {
  it('puts the text in the live region', () => {
    const { announce, message } = useAnnouncer();

    announce('Removed.');

    expect(message.value).toBe('Removed.');
  });

  it('shares one region between all callers', () => {
    useAnnouncer().announce('From one place.');

    expect(useAnnouncer().message.value).toBe('From one place.');
  });

  it('clears and rewrites the region when the same text is announced twice', async () => {
    const { announce, message } = useAnnouncer();
    announce('Again.');

    announce('Again.');
    expect(message.value).toBe('');
    await nextTick();

    expect(message.value).toBe('Again.');
  });
});
