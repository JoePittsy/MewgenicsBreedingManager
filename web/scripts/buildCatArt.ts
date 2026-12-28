/**
 * Turns the game's cat artwork into small packs that the site loads as it needs them.
 * Run: npm run cat-art
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { unzipSync } from 'fflate';
import { type ArtIndex, type KindArt, PART_KINDS, type PartKind } from '../src/art/artIndex';
import { BLOCKS, DisplayList } from './catArt/displayList';
import { packImage, readPalette, type ShapeImage, stretchBlock } from './catArt/images';
import { PartReader } from './catArt/readParts';

const SOURCE = new URL('../../src/', import.meta.url);
const OUTPUT = new URL('../src/art/data/', import.meta.url);
/** Small enough that a few cats don't fetch much they have no use for. */
const PACK_BYTES = 32 * 1024;
const IMAGES_AT_ONCE = 64;

/** Finds the first shape of each pack. */
function splitIntoPacks(sizes: readonly number[]): number[] {
  const packs = [0];
  let packed = 0;
  sizes.forEach((size, shape) => {
    if (packed + size > PACK_BYTES) {
      packs.push(shape);
      packed = 0;
    }
    packed += size;
  });
  return packs;
}

const read = (path: string) => new Uint8Array(readFileSync(new URL(path, SOURCE)));

const images = unzipSync(read('CatAssets/DefinedShapes.zip'));
const display = new DisplayList(read('CatAssets/swf_database/catparts.db'), read('CatAssets/swf_database/shapes.db'));

/** Shapes in the order they are first used, so that the shapes of one part end up near each other. */
const numbers = new Map<number, number>();
const reader = new PartReader(display, (shape) => {
  if (!images[`${shape}.png`]) return undefined;
  if (!numbers.has(shape)) numbers.set(shape, numbers.size);
  return numbers.get(shape);
});
const kinds = Object.fromEntries(PART_KINDS.map((kind) => [kind, reader.readKind(kind)])) as Record<PartKind, KindArt>;

const shapes: ShapeImage[] = [];
const files = await Promise.all(
  [...numbers.keys()].map((shape) => {
    const png = images[`${shape}.png`] as Uint8Array;
    return BLOCKS.has(shape) ? stretchBlock(png) : png;
  }),
);
for (let i = 0; i < files.length; i += IMAGES_AT_ONCE) {
  shapes.push(...(await Promise.all(files.slice(i, i + IMAGES_AT_ONCE).map(packImage))));
}

rmSync(OUTPUT, { recursive: true, force: true });
mkdirSync(OUTPUT);
const packs = splitIntoPacks(shapes.map(({ webp }) => webp.length));
packs.forEach((first, i) => {
  const pack = shapes.slice(first, packs[i + 1]).map(({ webp }) => webp);
  writeFileSync(new URL(`${i}.bin`, OUTPUT), Buffer.concat(pack));
});

const index: ArtIndex = {
  kinds,
  faces: reader.readFaces(),
  palette: await readPalette(read('palette.png')),
  sizes: shapes.map(({ webp }) => webp.length),
  greys: shapes.map(({ greys }) => greys),
  packs,
};
writeFileSync(new URL('index.json', OUTPUT), `${JSON.stringify(index)}\n`);
