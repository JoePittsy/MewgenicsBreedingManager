import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadSave } from '../../src/live/saveLink';

const LINK = 'https://cdn.steamusercontent.com/filedownload/0a1b2c3d';

function answer(body: BodyInit | null, init?: ResponseInit) {
  const fetch = vi.fn(() => Promise.resolve(new Response(body, init)));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

describe('downloading a save from its link', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('finds the link in other text, and keeps the time of the save', async () => {
    const fetch = answer('cats', { headers: { 'Last-Modified': 'Tue, 22 Dec 2026 17:48:00 GMT' } });
    const file = await downloadSave(`View Steam Cloud ${LINK} shared`);
    expect(fetch).toHaveBeenCalledWith(LINK, expect.anything());
    expect(file.lastModified).toBe(Date.UTC(2026, 11, 22, 17, 48));
    expect(await file.text()).toBe('cats');
  });

  it.each(['', 'steamcampaign02.sav', 'https://example.com/ugc/1/A/', 'https://steamusercontent.com.example.com/ugc/1/'])(
    'does not open "%s"',
    async (text) => {
      const fetch = answer('cats');
      await expect(downloadSave(text)).rejects.toThrow('not a link to a save');
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it('says what to do when the link has run out, or Steam cannot be reached', async () => {
    answer(null, { status: 404 });
    await expect(downloadSave(LINK)).rejects.toThrow('link has run out');
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    await expect(downloadSave(LINK)).rejects.toThrow('Check your connection');
  });
});
