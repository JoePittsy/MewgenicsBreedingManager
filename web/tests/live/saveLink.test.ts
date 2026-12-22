import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadSave } from '../../src/live/saveLink';

const LINK = 'https://cdn.steamusercontent.com/ugc/123456789/0A1B2C3D/';

function answer(body: BodyInit | null, init?: ResponseInit) {
  const fetch = vi.fn(() => Promise.resolve(new Response(body, init)));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

describe('downloading a save from its link', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('finds the link in other text, and keeps the name and time of the save', async () => {
    const fetch = answer('cats', {
      headers: {
        'Content-Disposition': 'attachment; filename="Glaiel Games%2FMewgenics%2F1%2Fsaves%2Fsteamcampaign02.sav"',
        'Last-Modified': 'Tue, 22 Dec 2026 17:48:00 GMT',
      },
    });
    const file = await downloadSave(`View Steam Cloud ${LINK} shared`);
    expect(fetch).toHaveBeenCalledWith(LINK, expect.anything());
    expect(file.name).toBe('steamcampaign02.sav');
    expect(file.lastModified).toBe(Date.UTC(2026, 11, 22, 17, 48));
    expect(await file.text()).toBe('cats');
  });

  it('works without a name', async () => {
    answer('cats');
    expect((await downloadSave(LINK)).name).toBe('Save from Steam');
  });

  it.each(['', 'steamcampaign02.sav', 'https://example.com/ugc/1/A/', 'https://steamusercontent.com.example.com/ugc/1/'])(
    'does not open "%s"',
    async (text) => {
      const fetch = answer('cats');
      await expect(downloadSave(text)).rejects.toThrow('not a link to a save');
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it('says what to do when Steam has no such file, or cannot be reached', async () => {
    answer(null, { status: 404 });
    await expect(downloadSave(LINK)).rejects.toThrow('Copy its link again');
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    await expect(downloadSave(LINK)).rejects.toThrow('Check your connection');
  });
});
