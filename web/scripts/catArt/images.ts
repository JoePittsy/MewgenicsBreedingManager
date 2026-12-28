import sharp from 'sharp';
import { BLOCK_SIZE } from './displayList';

/** Paler pixels are the soft edge of a shape. */
const SOLID = 250;
/** A grey counts when it covers this much of the shape. Rarer ones come from edges between two colours. */
const LEAST_SHARE = 0.01;
const LEAST_PIXELS = 6;
/** Greys closer than this are the same one, blurred. */
const MERGE_DISTANCE = 9;

export interface ShapeImage {
  webp: Uint8Array;
  greys: readonly number[];
}

function findStrongest(rgba: Uint8Array): number {
  let strongest = 0;
  for (let i = 3; i < rgba.length; i += 4) strongest = Math.max(strongest, rgba[i] as number);
  return strongest;
}

/** The most used greys among pixels that are at least this solid, darkest first. */
function commonGreys(rgba: Uint8Array, leastSolid: number): number[] {
  const counts = new Uint32Array(256);
  let solid = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    const red = rgba[i] as number;
    if ((rgba[i + 3] as number) < leastSolid) continue;
    solid += 1;
    if (red === rgba[i + 1] && red === rgba[i + 2]) counts[red] = (counts[red] as number) + 1;
  }
  const least = Math.max(LEAST_PIXELS, solid * LEAST_SHARE);
  const common = [...counts.keys()].filter((grey) => (counts[grey] as number) >= least);
  const byCount = common.sort((a, b) => (counts[b] as number) - (counts[a] as number));
  const kept: number[] = [];
  for (const grey of byCount) {
    if (kept.every((other) => Math.abs(other - grey) >= MERGE_DISTANCE)) kept.push(grey);
  }
  return kept.sort((a, b) => a - b);
}

/** The greys that a shape is painted with, darkest first. */
export function findGreys(rgba: Uint8Array): number[] {
  const greys = commonGreys(rgba, SOLID);
  // Some markings fade out all over, so their stronger half has to do.
  return greys.length > 0 ? greys : commonGreys(rgba, findStrongest(rgba) / 2);
}

export async function packImage(png: Uint8Array): Promise<ShapeImage> {
  const image = sharp(png).ensureAlpha();
  const [pixels, webp] = await Promise.all([
    image.clone().raw().toBuffer(),
    image.clone().webp({ lossless: true }).toBuffer(),
  ]);
  return { webp, greys: findGreys(pixels) };
}

/** Stretches a plain block of colour, without its soft edge. */
export async function stretchBlock(png: Uint8Array): Promise<Uint8Array> {
  const { width, height } = BLOCK_SIZE;
  const middle = sharp(png).extract({ left: 10, top: 10, width: 10, height: 10 });
  return middle.resize(width, height).png().toBuffer();
}

/** The game's palette as rows of 16 colours of 3 bytes. */
export async function readPalette(png: Uint8Array): Promise<string> {
  return (await sharp(png).removeAlpha().raw().toBuffer()).toString('base64');
}
