import { paletteRow } from '../core/look/look';
import { type ArrangedPart, arrange } from './arrange';
import { loadArtIndex } from './artFiles';
import type { ArtIndex } from './artIndex';
import { type Box, drawPart, getContext, type Paintbox, type PartPicture, placedShapes, surround } from './drawPart';
import type { Matrix } from './pose';
import { decodePalette, type Palette } from './recolour';
import { loadShapes } from './shapes';

interface PlacedPicture extends PartPicture {
  matrix: Matrix;
}

let palette: Palette | undefined;

/** The box around a picture after it has been moved into place. */
function moveBox({ left, top, right, bottom }: Box, [a, b, c, d, e, f]: Matrix): Box {
  const corners = [left, right].flatMap((x) => [top, bottom].map((y) => [a * x + c * y + e, b * x + d * y + f] as const));
  return surround(corners.map(([x, y]) => ({ left: x, top: y, right: x, bottom: y })));
}

function drawParts(parts: readonly ArrangedPart[], paintbox: Paintbox): PlacedPicture[] {
  return parts.flatMap((part) => {
    const picture = drawPart(part, paintbox);
    return picture ? [{ ...picture, matrix: part.matrix }] : [];
  });
}

/** Share of the square left empty along each edge. */
const MARGIN = 0.06;

/** Fits the pictures into the middle of a square. */
function assemble(pictures: readonly PlacedPicture[], size: number): OffscreenCanvas {
  const canvas = new OffscreenCanvas(size, size);
  const context = getContext(canvas);
  const { left, top, right, bottom } = surround(pictures.map(({ box, matrix }) => moveBox(box, matrix)));
  const room = size * (1 - MARGIN * 2);
  const scale = Math.min(room / (right - left), room / (bottom - top));
  const shiftX = (size - (left + right) * scale) / 2;
  const shiftY = (size - (top + bottom) * scale) / 2;
  context.imageSmoothingQuality = 'high';
  for (const { canvas: picture, box, matrix } of pictures) {
    context.setTransform(scale, 0, 0, scale, shiftX, shiftY);
    context.transform(...matrix);
    context.drawImage(picture, box.left, box.top);
  }
  return canvas;
}

function listShapes(parts: readonly ArrangedPart[]): number[] {
  return parts.flatMap(({ layers }) => layers.flatMap((layer) => [...placedShapes(layer)].map(({ shape }) => shape)));
}

async function paint(index: ArtIndex, look: readonly number[], size: number): Promise<ImageBitmap> {
  palette ??= decodePalette(index.palette);
  const parts = arrange(index, look);
  const shapes = await loadShapes(index, listShapes(parts));
  const pictures = drawParts(parts, { index, shapes, palette, row: paletteRow(look) });
  const canvas = pictures.length > 0 ? assemble(pictures, size) : new OffscreenCanvas(size, size);
  return canvas.transferToImageBitmap();
}

/** Draws a cat in a square of this many pixels. Loads only the artwork that it needs. */
export async function drawCat(look: readonly number[], size: number): Promise<ImageBitmap> {
  return paint(await loadArtIndex(), look, size);
}
