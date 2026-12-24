import { SqliteDatabase } from '../../src/core/sqlite/database';
import type { SqlValue } from '../../src/core/sqlite/record';

/** The game's artwork measures in twentieths of a pixel. */
const UNITS_PER_PIXEL = 20;
const DEEPEST = 5;

/**
 * Plain blocks of colour under many fur patterns. The game stretches each over the whole body part, but our copy of its
 * artwork says nothing about sizes, so they are made big enough for any part.
 */
export const BLOCKS: ReadonlySet<number> = new Set([589, 593, 597]);
export const BLOCK_SIZE = { width: 246, height: 216 };

/** A shape, or a sprite made of more of them, placed in one frame of a sprite. */
export interface Placement {
  id: number;
  isSprite: boolean;
  name: string;
  depth: number;
  x: number;
  y: number;
}

/** A shape and where its top left corner goes. */
export interface Spot {
  id: number;
  x: number;
  y: number;
}

type Frames = readonly (readonly Placement[] | undefined)[];

/** Columns that say whether a row has a position of its own, and whether it replaces what was at its depth. */
const HAS_POSITION = 16;
const IS_REPLACEMENT = 18;

function readPlacement([, depth, id, isSprite, name, , , x, y]: readonly SqlValue[]): Placement {
  return {
    id: Number(id),
    isSprite: isSprite === 1,
    name: String(name ?? ''),
    depth: Number(depth),
    x: Number(x) / UNITS_PER_PIXEL,
    y: Number(y) / UNITS_PER_PIXEL,
  };
}

/** What the game's artwork file says about which shapes go where. */
export class DisplayList {
  readonly #sprites: SqliteDatabase;
  readonly #tables = new Map<number, string>();
  readonly #corners = new Map<number, [x: number, y: number]>();
  readonly #frames = new Map<string, Frames>();

  constructor(sprites: Uint8Array, shapes: Uint8Array) {
    this.#sprites = new SqliteDatabase(sprites);
    this.#sprites.forEachRow('sprite_metadata', (rowId, [id, table]) => this.#tables.set(Number(id ?? rowId), String(table)));
    new SqliteDatabase(shapes).forEachRow('defined_shapes', (id, [, , left, , top]) => {
      this.#corners.set(id, [Number(left) / UNITS_PER_PIXEL, Number(top) / UNITS_PER_PIXEL]);
    });
  }

  /** Every frame of a sprite, back to front. Frames with nothing in them are left out. */
  frames(sprite: string | number): Frames {
    const table = typeof sprite === 'number' ? this.#tables.get(sprite) : sprite;
    if (table === undefined) return [];
    const known = this.#frames.get(table);
    if (known) return known;
    const frames: Placement[][] = [];
    const latest = new Map<number, Placement>();
    this.#sprites.forEachRow(table, (_rowId, row) => {
      const placement = readPlacement(row);
      const replaced = latest.get(placement.depth);
      // Something that replaces what was at its depth stays where that was, unless it has a position of its own.
      if (replaced && row[HAS_POSITION] !== 1 && row[IS_REPLACEMENT] === 1) {
        placement.x = replaced.x;
        placement.y = replaced.y;
      }
      latest.set(placement.depth, placement);
      (frames[Number(row[0])] ??= []).push(placement);
    });
    for (const frame of frames) frame?.sort((a, b) => a.depth - b.depth);
    this.#frames.set(table, frames);
    return frames;
  }

  /** The shapes that something is made of. */
  spots({ id, isSprite, x, y }: Placement, depth = 0): Spot[] {
    if (isSprite) {
      const parts = depth < DEEPEST ? (this.frames(id)[0] ?? []) : [];
      return parts.flatMap((part) => this.spots({ ...part, x: part.x + x, y: part.y + y }, depth + 1));
    }
    if (BLOCKS.has(id)) return [{ id, x: -BLOCK_SIZE.width / 2, y: -BLOCK_SIZE.height / 2 }];
    const corner = this.#corners.get(id);
    return corner ? [{ id, x: corner[0] + x, y: corner[1] + y }] : [];
  }
}
