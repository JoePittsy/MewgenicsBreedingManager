import type { ByteReader } from '../binary/byteReader';

/** These fields sit at fixed distances from the end of the block. */
const NEAREST_BIRTH_DAY = 100;
const FARTHEST_BIRTH_DAY = 110;
const DEATH_DAY = 95;
const CLASS_NAME_END = 115;

const LONGEST_CLASS_NAME = 29;
const SHORTEST_CLASS_NAME = 3;
const NO_CLASS = 'Colorless';
const LAST_PLAUSIBLE_DAY = 1_000_000;

/**
 * The birth day shifts by a few bytes between cats, so every plausible reading is returned,
 * latest first. `ageOf` picks the right one once today's date is known.
 */
export function readBirthDays(reader: ByteReader): number[] {
  const days: number[] = [];
  for (let distance = NEAREST_BIRTH_DAY; distance <= FARTHEST_BIRTH_DAY; distance++) {
    const day = reader.view.getUint32(reader.length - distance, true);
    if (day <= LAST_PLAUSIBLE_DAY) days.push(day);
  }
  return days.sort((a, b) => b - a);
}

export function readDeathDay(reader: ByteReader): number | null {
  const position = reader.length - DEATH_DAY;
  const isAlive = reader.view.getUint32(position + 4, true) !== 0;
  const day = reader.view.getUint32(position, true);
  return isAlive || day > LAST_PLAUSIBLE_DAY ? null : day;
}

/** Only the end of the class name has a fixed position, so each possible length is tried. */
export function readClassName(reader: ByteReader): string {
  const end = reader.length - CLASS_NAME_END;
  for (let length = SHORTEST_CLASS_NAME; length <= LONGEST_CLASS_NAME; length++) {
    reader.position = end - length - 8;
    if (reader.position < 0) return '';
    if (reader.size() !== length) continue;
    const name = reader.text(length);
    return name === NO_CLASS ? '' : name;
  }
  return '';
}
