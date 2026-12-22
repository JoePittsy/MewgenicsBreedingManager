import { describe, expect, it } from 'vitest';
import { isGameText } from '../../src/core/gpak/gameText';
import { listEntries, readEntry } from '../../src/core/gpak/gpak';

const encode = (text: string) => new TextEncoder().encode(text);

/** Builds an archive laid out like the game's: a list of names and sizes, then the contents. */
function buildGpak(files: Record<string, string>): Blob {
  const names = Object.keys(files);
  const count = new Uint8Array(new Uint32Array([names.length]).buffer);
  const list = names.flatMap((name) => {
    const bytes = encode(name);
    const size = encode(files[name] ?? '').length;
    return [new Uint8Array(new Uint16Array([bytes.length]).buffer), bytes, new Uint8Array(new Uint32Array([size]).buffer)];
  });
  return new Blob([count, ...list, ...Object.values(files)]);
}

describe('the game archive', () => {
  it('finds each file', async () => {
    const gpak = buildGpak({ 'swfs/art.swf': 'art', 'data\\text\\words.csv': 'KEY,en\nCAT,Größe', 'data/a.gon': 'x 1' });
    const entries = await listEntries(gpak);
    const contents = await Promise.all(entries.map(async (entry) => new TextDecoder().decode(await readEntry(gpak, entry))));
    expect(entries.map(({ name }) => name)).toEqual(['swfs/art.swf', 'data/text/words.csv', 'data/a.gon']);
    expect(contents).toEqual(['art', 'KEY,en\nCAT,Größe', 'x 1']);
    expect(entries.filter(isGameText).map(({ name }) => name)).toEqual(['data/text/words.csv', 'data/a.gon']);
  });

  it('reads a list that is longer than the first part read', async () => {
    const files = Object.fromEntries(Array.from({ length: 30_000 }, (_, i) => [`data/${'long'.repeat(10)}/${i}.gon`, `${i}`]));
    const gpak = buildGpak(files);
    const entries = await listEntries(gpak);
    expect(entries).toHaveLength(30_000);
    expect(new TextDecoder().decode(await readEntry(gpak, entries[29_999] as (typeof entries)[0]))).toBe('29999');
  });

  it.each(['', 'not an archive', 'SQLite format 3\0'.repeat(1_000), '\0\0\0\0'])('refuses other files', async (text) => {
    await expect(listEntries(new Blob([text]))).rejects.toThrow("not the game's resources.gpak");
  });
});
