import { ByteReader } from '../binary/byteReader';
import type { FurnitureItem } from '../model/save';

export function readFurniture(key: number, block: Uint8Array): FurnitureItem {
  const reader = new ByteReader(block);
  reader.skip(4); // Format version.
  const name = reader.text(reader.size());
  reader.skip(8);
  const room = reader.text(reader.size());
  return { key, name, room };
}
