import { ByteReader } from '../binary/byteReader';
import type { ParentKeys } from '../family/familyTree';
import { readHashTable } from './hashTable';

export interface Pedigree {
  parents: Map<number, ParentKeys>;
  /** Cats the game would let you send on an adventure. */
  accessible: Set<number>;
}

const PEDIGREE_ROW_BYTES = 32;
const INBREEDING_ROW_BYTES = 24;
const ACCESSIBLE_ROW_BYTES = 8;
const LARGEST_KEY = 1_000_000;

/** Reads a 64-bit cat key. Anything out of range means "nobody". */
function readKey(reader: ByteReader, position: number): number | null {
  reader.position = position;
  const key = reader.size();
  return key > 0 && key <= LARGEST_KEY ? key : null;
}

export function readPedigree(block: Uint8Array | undefined): Pedigree {
  const pedigree: Pedigree = { parents: new Map(), accessible: new Set() };
  if (!block) return pedigree;
  const table = new ByteReader(block);
  const row = new ByteReader(block);

  readHashTable(table, PEDIGREE_ROW_BYTES, (start) => {
    const key = readKey(row, start);
    if (key === null) return;
    const known = pedigree.parents.get(key);
    pedigree.parents.set(key, [
      readKey(row, start + 8) ?? known?.[0] ?? null,
      readKey(row, start + 16) ?? known?.[1] ?? null,
    ]);
  });
  // The game's own inbreeding cache. Skipped, because it is worked out from the family tree instead.
  readHashTable(table, INBREEDING_ROW_BYTES, () => undefined);
  readHashTable(table, ACCESSIBLE_ROW_BYTES, (start) => {
    const key = readKey(row, start);
    if (key !== null) pedigree.accessible.add(key);
  });
  return pedigree;
}
