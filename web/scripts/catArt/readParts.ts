import { type ArtIndex, type Drawing, FACE_PARTS, type KindArt, type PartFrame, type PartKind, type Point } from '../../src/art/artIndex';
import type { DisplayList, Placement } from './displayList';

const SPRITES: Record<PartKind, string> = {
  body: 'CatBody',
  head: 'CatHead',
  tail: 'CatTail',
  leg: 'CatLeg',
  ear: 'CatEar',
  eyeLeft: 'CatEye',
  eyeRight: 'CatEye_Right',
  brow: 'CatEyebrow',
  mouth: 'CatMouth',
};
/** Stands where each part of the face goes. */
const FACE_SPRITES: Record<(typeof FACE_PARTS)[number], number> = {
  earLeft: 10_988,
  earRight: 10_990,
  eyeLeft: 10_994,
  eyeRight: 11_000,
  mouth: 10_998,
};

const round = (value: number) => Math.round(value * 100) / 100;

/** Reads the parts that cats are made of. `numberOf` gives each shape its number, or undefined if it has no image. */
export class PartReader {
  readonly #display: DisplayList;
  readonly #numberOf: (shape: number) => number | undefined;

  constructor(display: DisplayList, numberOf: (shape: number) => number | undefined) {
    this.#display = display;
    this.#numberOf = numberOf;
  }

  readKind(kind: PartKind): KindArt {
    const frames = this.#display.frames(SPRITES[kind]);
    const places = frames.flatMap((frame) => frame ?? []);
    const drawings = (name: string, firstId: number) => {
      const sprite = places.find((place) => place.name === name);
      return sprite ? this.#readDrawings(sprite.id, firstId) : {};
    };
    return {
      frames: Object.fromEntries(
        frames.flatMap((frame, i): [number, PartFrame][] => {
          const part = frame && this.#readFrame(frame);
          return part ? [[i + 1, part]] : [];
        }),
      ),
      patterns: drawings('tex', 1),
      scars: drawings('scars', 0), // The first frame is a part without scars.
    };
  }

  readFaces(): ArtIndex['faces'] {
    const faces: Record<string, readonly number[]> = {};
    this.#display.frames('CatHeadPlacements').forEach((frame, i) => {
      const head = frame?.find(({ name }) => !name);
      if (!frame || !head) return;
      const places = FACE_PARTS.map((part) => frame.find(({ id }) => id === FACE_SPRITES[part]));
      if (places.some((place) => !place)) return;
      faces[i + 1] = places.flatMap((place) => (place ? [round(place.x - head.x), round(place.y - head.y)] : []));
    });
    return faces;
  }

  #draw(places: readonly Placement[]): Drawing {
    return places.flatMap((place) =>
      this.#display.spots(place).flatMap(({ id, x, y }) => {
        const shape = this.#numberOf(id);
        return shape === undefined ? [] : [shape, round(x), round(y)];
      }),
    );
  }

  /** The named sprites inside are for old cats, whose grey hair and wrinkles are not drawn. */
  #readDrawings(sprite: number, firstId: number): Record<string, Drawing> {
    const drawings = this.#display.frames(sprite).map((frame) => this.#draw(frame?.filter(({ name }) => !name) ?? []));
    return Object.fromEntries(drawings.map((drawing, i) => [i + firstId, drawing] as const).filter(([, { length }]) => length > 0));
  }

  #readFrame(frame: readonly Placement[]): PartFrame | undefined {
    const plain = frame.filter(({ name }) => !name);
    const pattern = frame.find(({ name }) => name === 'tex');
    const scars = frame.find(({ name }) => name === 'scars');
    // The pattern is painted onto what lies under it. Without a pattern, nothing needs to be kept apart.
    const isUnder = ({ depth }: Placement) => !pattern || depth < pattern.depth;
    const fill = this.#draw(plain.filter(isUnder));
    const outline = this.#draw(plain.filter((place) => !isUnder(place)));
    if (fill.length + outline.length === 0) return undefined;
    const at = (place: Placement): Point => [round(place.x), round(place.y)];
    if (!pattern) return [fill, outline];
    return scars ? [fill, outline, at(pattern), at(scars)] : [fill, outline, at(pattern)];
  }
}
