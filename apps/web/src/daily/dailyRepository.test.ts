import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { dailyFileUrl, fetchDaily, fetchManifest } from './dailyRepository';

const FIXTURE_DIR = resolve(import.meta.dirname, '../../../../packages/cli/test/fixtures/daily');
const DATE = '2027-01-04';

function fixtureText(date: string): string {
  return readFileSync(`${FIXTURE_DIR}/${date.slice(0, 4)}/${date}.json`, 'utf8');
}

function respondWith(body: string, status = 200): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(body, { status }))),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('dailyFileUrl', () => {
  it('puts the file under its year folder', () => {
    expect(dailyFileUrl(DATE)).toMatch(/daily\/2027\/2027-01-04\.json$/);
  });
});

describe('fetchDaily', () => {
  it('parses a daily file and keeps its solution', async () => {
    respondWith(fixtureText(DATE));

    const loaded = await fetchDaily(DATE);

    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.value.solution).toBeDefined();
      expect(loaded.value.file.meta?.daily?.date).toBe(DATE);
    }
  });

  it('uses default caching, since the files never change', async () => {
    respondWith(fixtureText(DATE));

    await fetchDaily(DATE);

    expect(vi.mocked(fetch).mock.calls[0]?.[1]).toBeUndefined();
  });

  it('returns NOT_FOUND for a 404', async () => {
    respondWith('', 404);

    expect(await fetchDaily(DATE)).toEqual({ ok: false, code: 'NOT_FOUND' });
  });

  it('returns NETWORK for a server error and for a failed request', async () => {
    respondWith('', 500);
    expect(await fetchDaily(DATE)).toEqual({ ok: false, code: 'NETWORK' });

    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    );
    expect(await fetchDaily(DATE)).toEqual({ ok: false, code: 'NETWORK' });
  });

  it('returns BAD_FILE for text that is not JSON or not a puzzle', async () => {
    respondWith('<html>not json</html>');
    expect(await fetchDaily(DATE)).toEqual({ ok: false, code: 'BAD_FILE' });

    respondWith('{"format":"something-else"}');
    expect(await fetchDaily(DATE)).toEqual({ ok: false, code: 'BAD_FILE' });
  });

  it('returns WRONG_DATE when the file belongs to another day', async () => {
    respondWith(fixtureText('2027-01-05'));

    expect(await fetchDaily(DATE)).toEqual({ ok: false, code: 'WRONG_DATE' });
  });
});

describe('fetchManifest', () => {
  it('asks the server to revalidate', async () => {
    respondWith('{"first":"2027-01-01","last":"2027-01-07","files":7}');

    const loaded = await fetchManifest();

    expect(loaded).toEqual({
      ok: true,
      value: { first: '2027-01-01', last: '2027-01-07', files: 7 },
    });
    expect(vi.mocked(fetch).mock.calls[0]?.[1]).toEqual({ cache: 'no-cache' });
  });

  it('returns NOT_FOUND for a 404 and BAD_FILE for a wrong shape', async () => {
    respondWith('', 404);
    expect(await fetchManifest()).toEqual({ ok: false, code: 'NOT_FOUND' });

    respondWith('{"first":1}');
    expect(await fetchManifest()).toEqual({ ok: false, code: 'BAD_FILE' });
  });
});
