import { type LookPart, partLook } from '../core/look/look';
import { type ArtIndex, type Drawing, FACE_PARTS, type PartKind, type Point } from './artIndex';
import { BODY_POSE, BROW_HEIGHT, HEAD_POSITION, type Matrix } from './pose';

/** Shapes that are painted together. */
export interface Layer {
  drawing: Drawing;
  offset: Point;
  /** The bare coat, which is painted in one of the cat's own colours. */
  isCoat: boolean;
  /** Only shows on what is already there, as fur patterns and scars do. */
  isClipped: boolean;
}

/** One body part, ready to draw. */
export interface ArrangedPart {
  layers: readonly Layer[];
  matrix: Matrix;
}

const KINDS: Record<LookPart, PartKind> = {
  body: 'body',
  head: 'head',
  tail: 'tail',
  legLeft: 'leg',
  legRight: 'leg',
  armLeft: 'leg',
  armRight: 'leg',
  eyeLeft: 'eyeLeft',
  eyeRight: 'eyeRight',
  browLeft: 'brow',
  browRight: 'brow',
  earLeft: 'ear',
  earRight: 'ear',
  mouth: 'mouth',
};
/** Drawn with the artwork of the left one, turned around. */
const MIRRORED: ReadonlySet<LookPart> = new Set(['earRight', 'browRight']);
const NOWHERE: Point = [0, 0];

function readLayers({ kinds }: ArtIndex, look: readonly number[], part: LookPart): Layer[] {
  const { frames, patterns, scars } = kinds[KINDS[part]];
  const { art, pattern, scar } = partLook(look, part);
  const frame = frames[art];
  if (!frame) return [];
  const [fill, outline, patternAt, scarsAt] = frame;
  const clipped = (drawing: Drawing | undefined, offset: Point | undefined) =>
    drawing && offset ? [{ drawing, offset, isCoat: false, isClipped: true }] : [];
  return [
    { drawing: fill, offset: NOWHERE, isCoat: patternAt !== undefined, isClipped: false },
    ...clipped(patterns[pattern], patternAt),
    ...clipped(scars[scar], scarsAt),
    { drawing: outline, offset: NOWHERE, isCoat: false, isClipped: false },
  ];
}

/** Where each part of the face goes. */
function placeFace(index: ArtIndex, look: readonly number[]): Map<LookPart, Point> {
  const face = index.faces[partLook(look, 'head').art];
  const places = new Map<LookPart, Point>();
  if (!face) return places;
  FACE_PARTS.forEach((part, i) => {
    places.set(part, [HEAD_POSITION[0] + (face[i * 2] ?? 0), HEAD_POSITION[1] + (face[i * 2 + 1] ?? 0)]);
  });
  for (const [eye, brow] of [['eyeLeft', 'browLeft'], ['eyeRight', 'browRight']] as const) {
    const [x, y] = places.get(eye) ?? NOWHERE;
    places.set(brow, [x, y - BROW_HEIGHT]);
  }
  return places;
}

/** Works out what to draw for a cat, back to front. */
export function arrange(index: ArtIndex, look: readonly number[]): ArrangedPart[] {
  const place = (part: LookPart, matrix: Matrix) => ({ layers: readLayers(index, look, part), matrix });
  const face = placeFace(index, look);
  const onHead = (...parts: LookPart[]) =>
    parts.flatMap((part) => {
      const at = face.get(part);
      return at ? [place(part, [MIRRORED.has(part) ? -1 : 1, 0, 0, 1, ...at])] : [];
    });
  return [
    ...BODY_POSE.map(({ part, matrix }) => place(part, matrix)),
    ...onHead('earLeft', 'earRight'),
    place('head', [1, 0, 0, 1, ...HEAD_POSITION]),
    ...onHead('eyeLeft', 'eyeRight', 'mouth', 'browLeft', 'browRight'),
  ].filter(({ layers }) => layers.length > 0);
}
