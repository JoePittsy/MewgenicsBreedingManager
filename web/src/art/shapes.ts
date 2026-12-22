import { loadShapeFile } from './artFiles';
import type { ArtIndex } from './artIndex';

/** Enough for a screen full of cats. Unpacked images are big, so they can't all be kept. */
const MOST_KEPT = 600;

/** Recently used shapes, oldest first. */
const kept = new Map<number, Promise<ImageData>>();

async function unpack(index: ArtIndex, shape: number): Promise<ImageData> {
  const image = await createImageBitmap(await loadShapeFile(index, shape));
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
  context.drawImage(image, 0, 0);
  image.close();
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

function loadShape(index: ArtIndex, shape: number): Promise<ImageData> {
  const pixels = kept.get(shape) ?? unpack(index, shape);
  kept.delete(shape);
  kept.set(shape, pixels);
  pixels.catch(() => kept.delete(shape));
  return pixels;
}

/** Loads the pixels of shapes, in the artwork's own colours. Copy them before changing them. */
export async function loadShapes(index: ArtIndex, shapes: Iterable<number>): Promise<Map<number, ImageData>> {
  const wanted = [...new Set(shapes)];
  const loaded = await Promise.all(wanted.map(async (shape) => [shape, await loadShape(index, shape)] as const));
  for (const shape of [...kept.keys()].slice(0, Math.max(0, kept.size - MOST_KEPT))) kept.delete(shape);
  return new Map(loaded);
}
