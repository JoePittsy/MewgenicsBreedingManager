import type { ByteReader } from '../binary/byteReader';

/** How far the class name ends from the end of the block. Some cats have a byte more after it than others. */
const CLASS_NAME_ENDS = [115, 116];
const LONGEST_CLASS_NAME = 29;
const SHORTEST_CLASS_NAME = 3;
const NO_CLASS = 'Colorless';
const INBREEDING_BYTES = 8;

export interface Lifecycle {
  className: string;
  level: number;
  birthDay: number | null;
  deathDay: number | null;
}

/** Only the end of the class name has a known position, so each possible length is tried. */
function readClassName(reader: ByteReader): string | null {
  for (const distance of CLASS_NAME_ENDS) {
    const end = reader.length - distance;
    for (let length = SHORTEST_CLASS_NAME; length <= LONGEST_CLASS_NAME && end - length >= 8; length++) {
      reader.position = end - length - 8;
      if (reader.size() === length) return reader.text(length);
    }
  }
  return null;
}

export function readLifecycle(reader: ByteReader): Lifecycle {
  const className = readClassName(reader);
  if (className === null) return { className: '', level: 0, birthDay: null, deathDay: null };
  const level = reader.u32();
  reader.skip(INBREEDING_BYTES);
  const birthDay = reader.i32();
  reader.skip(4); // Days are stored in 8 bytes.
  const deathDay = reader.i32();
  return { className: className === NO_CLASS ? '' : className, level, birthDay, deathDay: deathDay < 0 ? null : deathDay };
}
