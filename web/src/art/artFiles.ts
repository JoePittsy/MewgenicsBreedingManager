import type { ArtIndex } from './artIndex';
import indexUrl from './data/index.json?url';

const PACK_URLS: Record<string, string> = import.meta.glob('./data/*.bin', { query: '?url', import: 'default', eager: true });

async function download(url: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load the cat artwork (${response.status})`);
  return response;
}

/** Keeps what `load` returns for each key. A failed one is tried again the next time. */
function remember<Key, Value>(load: (key: Key) => Promise<Value>): (key: Key) => Promise<Value> {
  const loaded = new Map<Key, Promise<Value>>();
  return (key) => {
    const known = loaded.get(key);
    if (known) return known;
    const loading = load(key);
    loaded.set(key, loading);
    loading.catch(() => loaded.delete(key));
    return loading;
  };
}

const loadIndexFile = remember(async (url: string) => (await (await download(url)).json()) as ArtIndex);

const loadPack = remember(async (pack: number) => (await download(PACK_URLS[`./data/${pack}.bin`] ?? '')).arrayBuffer());

export function loadArtIndex(): Promise<ArtIndex> {
  return loadIndexFile(indexUrl);
}

/** Gets the image file of one shape, from the pack that holds it. */
export async function loadShapeFile({ packs, sizes }: ArtIndex, shape: number): Promise<Blob> {
  const pack = packs.findLastIndex((first) => first <= shape);
  const bytes = await loadPack(pack);
  const start = sizes.slice(packs[pack], shape).reduce((sum, size) => sum + size, 0);
  return new Blob([bytes.slice(start, start + (sizes[shape] ?? 0))], { type: 'image/webp' });
}
