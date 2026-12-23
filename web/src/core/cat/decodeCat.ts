import { ByteReader } from '../binary/byteReader';
import { decompressLz4Block } from '../binary/lz4';
import { readLook } from '../look/look';
import type { PartyMember } from '../model/adventure';
import type { CatRecord } from '../model/cat';
import { readMutations } from '../mutations/readMutations';
import { readAbilities } from './abilities';
import { readCondition } from './condition';
import { readItems } from './items';
import { readLifecycle } from './lifecycle';
import { readPersonality } from './personality';
import { readRecord } from './record';
import { readStats } from './stats';

const PARENT_ID_BYTES = 16;
const BYTES_BEFORE_APPEARANCE = 68;
const APPEARANCE_BYTES = 72 * 4;
const BYTES_AFTER_APPEARANCE = 12;
const ITEM_SLOTS = 5;

/** Reused for every cat, so decoding thousands of them does not allocate thousands of buffers. */
let scratch = new Uint8Array(4096);

/** Decompresses a cat into the shared buffer, which is only valid until the next call. */
function decompress(block: Uint8Array): ByteReader {
  const size = new DataView(block.buffer, block.byteOffset).getUint32(0, true);
  if (size > scratch.length) scratch = new Uint8Array(size * 2);
  decompressLz4Block(block.subarray(4), scratch);
  return new ByteReader(scratch.subarray(0, size));
}

/** Where a cat's marks are, counted from the end of its name tag, and which of them says that it is retired. */
const MARKS = 8;
const RETIRED = 2;

/** Reads everything up to and including the stats. What comes after that has no fixed position. */
function readStart(reader: ByteReader, key: number) {
  reader.skip(4); // Breed.
  const id = reader.id();
  const name = reader.utf16String();
  reader.string(); // Name tag.

  const isRetired = (reader.view.getUint8(reader.position + MARKS) & RETIRED) !== 0;
  const personality = readPersonality(reader, reader.position, key);
  reader.skip(PARENT_ID_BYTES);
  reader.string(); // Collar.
  reader.skip(BYTES_BEFORE_APPEARANCE);
  const mutations = readMutations(reader);
  const look = readLook(reader);
  reader.skip(APPEARANCE_BYTES + BYTES_AFTER_APPEARANCE);
  reader.string(); // Voice, which repeats the gender.
  reader.skip(8);

  return { id, name, isRetired, personality, look, mutations, stats: readStats(reader, mutations) };
}

/**
 * Decodes one row of the save's `cats` table.
 * The result depends only on the row itself, so an unchanged row never needs decoding twice.
 */
export function decodeCat(key: number, block: Uint8Array): CatRecord {
  const reader = decompress(block);
  const { id, name, isRetired, personality, look, mutations, stats } = readStart(reader, key);
  const abilities = readAbilities(reader);
  const { className, birthDay, deathDay } = readLifecycle(reader);
  return {
    key,
    id,
    name,
    ...personality,
    look,
    baseStats: stats.base,
    totalStats: stats.total,
    isRetired,
    ...abilities,
    mutations: mutations.filter((mutation) => !mutation.isDefect),
    defects: mutations.filter((mutation) => mutation.isDefect),
    birthDay,
    deathDay,
    className,
  };
}

/** Decodes how a cat is doing on an adventure, which is of no use for the ones at home. */
export function decodePartyMember(key: number, block: Uint8Array): PartyMember {
  const reader = decompress(block);
  readStart(reader, key);
  const condition = readCondition(reader);
  readAbilities(reader);
  const items = readItems(reader, ITEM_SLOTS);
  const { level } = readLifecycle(reader);
  return { key, level, ...condition, items, ...readRecord(reader) };
}
