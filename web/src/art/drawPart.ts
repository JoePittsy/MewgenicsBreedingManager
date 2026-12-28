import type { ArrangedPart, Layer } from './arrange';
import type { ArtIndex } from './artIndex';
import { type Palette, recolour } from './recolour';

/** Everything needed to paint one cat. */
export interface Paintbox {
  index: ArtIndex;
  shapes: ReadonlyMap<number, ImageData>;
  palette: Palette;
  row: number;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface PartPicture {
  canvas: OffscreenCanvas;
  box: Box;
}

/** Shapes and where they go: whole layers are lists of three numbers for each. */
export function* placedShapes({ drawing, offset }: Layer) {
  for (let i = 0; i < drawing.length; i += 3) {
    const [shape, x, y] = drawing.slice(i, i + 3) as [number, number, number];
    yield { shape, x: x + offset[0], y: y + offset[1] };
  }
}

/** The smallest box around several others. */
export function surround(boxes: readonly Box[]): Box {
  return {
    left: Math.min(...boxes.map(({ left }) => left)),
    top: Math.min(...boxes.map(({ top }) => top)),
    right: Math.max(...boxes.map(({ right }) => right)),
    bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
  };
}

/** The part of the canvas that a body part needs. Patterns and scars never reach outside it. */
function measure(layers: readonly Layer[], { shapes }: Paintbox): Box | null {
  const boxes = layers
    .filter(({ isClipped }) => !isClipped)
    .flatMap((layer) => [...placedShapes(layer)])
    .flatMap(({ shape, x, y }): Box[] => {
      const size = shapes.get(shape);
      return size ? [{ left: x, top: y, right: x + size.width, bottom: y + size.height }] : [];
    });
  return boxes.length > 0 ? surround(boxes) : null;
}

export function getContext(canvas: OffscreenCanvas): OffscreenCanvasRenderingContext2D {
  return canvas.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
}

function paintShape(shape: number, isCoat: boolean, { index, shapes, palette, row }: Paintbox): OffscreenCanvas | null {
  const original = shapes.get(shape);
  if (!original) return null;
  const pixels = new ImageData(new Uint8ClampedArray(original.data), original.width, original.height);
  recolour(pixels, { palette, row, greys: index.greys[shape] ?? [], isCoat });
  const canvas = new OffscreenCanvas(pixels.width, pixels.height);
  getContext(canvas).putImageData(pixels, 0, 0);
  return canvas;
}

/** Paints one body part on a canvas of its own, so that its pattern and scars only cover that part. */
export function drawPart({ layers }: ArrangedPart, paintbox: Paintbox): PartPicture | null {
  const box = measure(layers, paintbox);
  if (!box) return null;
  const canvas = new OffscreenCanvas(Math.ceil(box.right - box.left), Math.ceil(box.bottom - box.top));
  const context = getContext(canvas);
  for (const layer of layers) {
    context.globalCompositeOperation = layer.isClipped ? 'source-atop' : 'source-over';
    for (const { shape, x, y } of placedShapes(layer)) {
      const image = paintShape(shape, layer.isCoat, paintbox);
      if (image) context.drawImage(image, x - box.left, y - box.top);
    }
  }
  return { canvas, box };
}
