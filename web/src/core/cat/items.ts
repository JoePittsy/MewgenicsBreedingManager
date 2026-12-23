import type { ByteReader } from '../binary/byteReader';

/** The layout of an item, which the game gives a number to. */
const LAYOUT = 5;
const BYTES_AFTER_NAMES = 18;
const NONE: readonly string[] = [];

/** Reads the ids of the items in a row of slots, some of which may be empty. Stops at a layout it does not know. */
export function readItems(reader: ByteReader, slots: number): readonly string[] {
  const items: string[] = [];
  for (let slot = 0; slot < slots && reader.u32() === LAYOUT; slot++) {
    if (reader.u8() === 0) continue;
    const id = reader.string();
    if (id === null) break;
    items.push(id);
    reader.string(); // What the item rolled, such as a stat.
    reader.skip(BYTES_AFTER_NAMES);
  }
  return items.length > 0 ? items : NONE;
}
