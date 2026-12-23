import type { ByteReader } from '../binary/byteReader';

/** Stored in place of a number for a cat at full health. */
const FULL_HEALTH = 0x3fff_ffff;
const BYTES_BEFORE_EFFECTS = 6;
const NONE: readonly string[] = [];

export interface Condition {
  health: number | null;
  carriedEffects: readonly string[];
}

/** Reads how a cat came out of its last fight. This comes straight after its stats. */
export function readCondition(reader: ByteReader): Condition {
  reader.string(); // The latest injury. `readRecord` finds all of them.
  const health = reader.i32();
  reader.skip(BYTES_BEFORE_EFFECTS);
  const effects: string[] = [];
  for (let remaining = reader.u32(); remaining > 0; remaining--) {
    const effect = reader.string();
    if (effect === null) break;
    effects.push(effect);
    reader.skip(4);
  }
  return { health: health === FULL_HEALTH ? null : health, carriedEffects: effects.length > 0 ? effects : NONE };
}
