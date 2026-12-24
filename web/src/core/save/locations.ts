import { ByteReader } from '../binary/byteReader';

const BYTES_AFTER_ROOM = 24;

/** Reads which room each cat in the house is in, by cat key. */
export function readHouse(block: Uint8Array | undefined): Map<number, string> {
  const rooms = new Map<number, string>();
  if (!block || block.length < 8) return rooms;
  const reader = new ByteReader(block);
  reader.skip(4);
  for (let remaining = reader.u32(); remaining > 0 && reader.position + 16 <= reader.length; remaining--) {
    const key = reader.size();
    rooms.set(key, reader.text(reader.size()));
    reader.skip(BYTES_AFTER_ROOM);
  }
  return rooms;
}

/** Reads the keys of the cats that are out on an adventure. */
export function readAdventurers(block: Uint8Array | undefined): Set<number> {
  const keys = new Set<number>();
  if (!block || block.length < 12) return keys;
  const reader = new ByteReader(block);
  reader.skip(4);
  for (let remaining = reader.size(); remaining > 0 && reader.position + 8 <= reader.length; remaining--) keys.add(reader.size());
  return keys;
}
