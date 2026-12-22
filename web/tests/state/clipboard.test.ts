import { afterEach, describe, expect, it, vi } from 'vitest';
import { readClipboard } from '../../src/state/clipboard';

const LINK = 'https://cdn.steamusercontent.com/filedownload/0a1b2c3d';

function copied(...items: Record<string, string>[]) {
  const read = () =>
    Promise.resolve(
      items.map((item) => ({
        types: Object.keys(item),
        getType: (type: string) => Promise.resolve(new Blob([item[type] ?? ''])),
      })),
    );
  vi.stubGlobal('navigator', { clipboard: { read } });
}

describe('reading the clipboard', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reads a link copied from the Share menu of an iPhone', async () => {
    copied({ 'text/uri-list': LINK });
    expect(await readClipboard()).toBe(LINK);
  });

  it('reads plain text, and leaves out pictures', async () => {
    copied({ 'text/plain': LINK }, { 'image/png': 'picture' });
    expect(await readClipboard()).toBe(LINK);
  });

  it('says so when the browser does not allow it', async () => {
    vi.stubGlobal('navigator', { clipboard: { read: () => Promise.reject(new Error('NotAllowedError')) } });
    await expect(readClipboard()).rejects.toThrow('did not let us paste');
  });
});
