import type { ByteReader } from '../binary/byteReader';
import areas from '../gameData/areas.json';

/** These sit at fixed distances from the end of a cat. */
const AREAS_CLEARED = 75;
const INJURIES = 64;
const INJURY_KINDS = INJURIES / 4;
const NO_AREAS: readonly string[] = [];
const NO_INJURIES: readonly number[] = [];

export interface AdventureRecord {
  areasCleared: readonly string[];
  injuries: readonly number[];
}

/** Reads what a cat has been through on its adventures. */
export function readRecord(reader: ByteReader): AdventureRecord {
  reader.position = reader.length - AREAS_CLEARED;
  const cleared = reader.u32();
  reader.position = reader.length - INJURIES;
  const injuries: number[] = [];
  for (let kind = 0; kind < INJURY_KINDS; kind++) {
    for (let count = reader.i32(); count > 0; count--) injuries.push(kind);
  }
  return {
    areasCleared: cleared === 0 ? NO_AREAS : areas.filter((_, i) => cleared & (1 << i)).map(({ id }) => id),
    injuries: injuries.length > 0 ? injuries : NO_INJURIES,
  };
}
