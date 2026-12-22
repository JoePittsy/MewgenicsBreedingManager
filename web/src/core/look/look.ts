import type { ByteReader } from '../binary/byteReader';

/** Body parts, in the order that saves list them. */
export const LOOK_PARTS = [
  'body',
  'head',
  'tail',
  'legLeft',
  'legRight',
  'armLeft',
  'armRight',
  'eyeLeft',
  'eyeRight',
  'browLeft',
  'browRight',
  'earLeft',
  'earRight',
  'mouth',
] as const;

export type LookPart = (typeof LOOK_PARTS)[number];

/** Ids in the game's artwork, or 0 for none. */
export interface PartLook {
  art: number;
  /** Fur pattern. Each part has its own, as a kitten can get parts from either parent. */
  pattern: number;
  scar: number;
}

/** Positions in the save's appearance table. */
const COLOURS = 1;
const CLASS_COLOURS = 2;
const FIRST_PART = 3;
const NUMBERS_PER_PART = 5;
/** Higher numbers mean that the part is missing, or that the cat has no class colours. */
const HIGHEST_ID = 0xffff;

const NUMBERS_KEPT = 3;

/**
 * Reads what a cat looks like from the appearance table at the reader's position: its row in the game's palette, then
 * the three ids of each part. A plain list is quick to copy and compare. Does not move the reader.
 */
export function readLook({ view, position }: ByteReader): number[] {
  const read = (index: number) => {
    const id = view.getUint32(position + index * 4, true);
    return id > HIGHEST_ID ? 0 : id;
  };
  const look = [read(CLASS_COLOURS) || read(COLOURS)];
  LOOK_PARTS.forEach((_part, i) => {
    const first = FIRST_PART + i * NUMBERS_PER_PART;
    look.push(read(first), read(first + 1), read(first + 2));
  });
  return look;
}

export function paletteRow(look: readonly number[]): number {
  return look[0] ?? 0;
}

export function partLook(look: readonly number[], part: LookPart): PartLook {
  const first = 1 + LOOK_PARTS.indexOf(part) * NUMBERS_KEPT;
  return { art: look[first] ?? 0, pattern: look[first + 1] ?? 0, scar: look[first + 2] ?? 0 };
}
