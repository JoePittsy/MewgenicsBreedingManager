import { ByteReader } from '../binary/byteReader';
import type { ParentKeys } from '../family/familyTree';
import { readHashTable } from './hashTable';

/** Both parents of each cat by its key, as far as the game knows them. */
export type Pedigree = Map<number, ParentKeys>;

const ROW_BYTES = 32;
const LARGEST_KEY = 1_000_000;

/** Reads a 64-bit cat key. Anything out of range means "nobody". */
function readKey(reader: ByteReader, position: number): number | null {
  reader.position = position;
  const key = reader.size();
  return key > 0 && key <= LARGEST_KEY ? key : null;
}

/**
 * Reads who everyone's parents are. After that come the game's own inbreeding values, which we work out from the
 * family tree instead, and a list of the cats that are around.
 */
export function readPedigree(block: Uint8Array | undefined): Pedigree {
  const parents: Pedigree = new Map();
  if (!block) return parents;
  const row = new ByteReader(block);
  readHashTable(new ByteReader(block), ROW_BYTES, (start) => {
    const key = readKey(row, start);
    if (key === null) return;
    const known = parents.get(key);
    parents.set(key, [readKey(row, start + 8) ?? known?.[0] ?? null, readKey(row, start + 16) ?? known?.[1] ?? null]);
  });
  return parents;
}
