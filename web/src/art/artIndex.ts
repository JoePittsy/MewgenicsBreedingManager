/** Kinds of artwork. Left and right share theirs, except for eyes. */
export const PART_KINDS = ['body', 'head', 'tail', 'leg', 'ear', 'eyeLeft', 'eyeRight', 'brow', 'mouth'] as const;

export type PartKind = (typeof PART_KINDS)[number];

/** Shapes on top of each other, back to front: `[shape, x, y, ...]`, where x and y are its top left corner in pixels. */
export type Drawing = readonly number[];

export type Point = readonly [x: number, y: number];

/** The coloured-in part of a body part, its outline, and where its fur pattern and scars go. */
export type PartFrame = readonly [fill: Drawing, outline: Drawing, pattern?: Point, scars?: Point];

export interface KindArt {
  /** Each of these is by the id that saves use. */
  frames: Readonly<Record<string, PartFrame>>;
  patterns: Readonly<Record<string, Drawing>>;
  scars: Readonly<Record<string, Drawing>>;
}

/** Parts of the face, in the order that `ArtIndex.faces` gives their positions. */
export const FACE_PARTS = ['earLeft', 'earRight', 'eyeLeft', 'eyeRight', 'mouth'] as const;

/** What `npm run cat-art` writes about the artwork. The images themselves are in numbered packs. */
export interface ArtIndex {
  kinds: Readonly<Record<PartKind, KindArt>>;
  /** By head: x and y of each of `FACE_PARTS`, measured from the head. */
  faces: Readonly<Record<string, readonly number[]>>;
  /** Rows of 16 colours of 3 bytes, in base64. */
  palette: string;
  /** Size in bytes of each shape's image. */
  sizes: readonly number[];
  /** Greys that each shape is painted with. They stand for colours of the palette. */
  greys: readonly (readonly number[])[];
  /** The first shape in each pack. */
  packs: readonly number[];
}
