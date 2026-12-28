import { linkWorker } from './link';
import { PictureQueue } from './pictureQueue';

export interface ArtJobs {
  drawCat: { input: { look: readonly number[]; size: number }; result: ImageBitmap };
}

const ask = linkWorker<ArtJobs>(() => new Worker(new URL('./artWorker.ts', import.meta.url), { type: 'module' }));
const queue = new PictureQueue<ImageBitmap>();

/** Draws a cat in a square of this many pixels. Cats that look the same share a picture. */
export function pictureOf(look: readonly number[], size: number, signal: AbortSignal): Promise<ImageBitmap> {
  return queue.get(`${size}:${look.join()}`, () => ask('drawCat', { look, size }), signal);
}
