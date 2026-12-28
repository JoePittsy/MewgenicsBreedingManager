import type { ByteReader } from '../binary/byteReader';

const CONTROL_PADDING = 17;
const LARGEST_FILLED_CONTROL = 0x7f;
const VERSION_MARK = 0xffff_ffff;

/**
 * Reads one of the hash tables the game writes straight from memory: sizes, one control byte per
 * slot, then the slots. Leaves the reader at the start of the next table.
 */
export function readHashTable(reader: ByteReader, rowBytes: number, visit: (rowStart: number) => void): void {
  if (reader.position + 24 > reader.length) return;
  const hasVersion = reader.view.getUint32(reader.position + 4, true) === VERSION_MARK;
  if (hasVersion) reader.skip(8);
  reader.skip(8); // Number of filled slots.
  const capacity = reader.size();

  const controls = reader.position;
  const rows = controls + capacity + CONTROL_PADDING;
  const end = rows + capacity * rowBytes;
  if (end > reader.length) throw new Error('Family records are damaged');
  for (let i = 0; i < capacity; i++) {
    if ((reader.bytes[controls + i] as number) <= LARGEST_FILLED_CONTROL) visit(rows + i * rowBytes);
  }
  reader.position = end + 8; // Skips the count of slots left before the table grows.
}
